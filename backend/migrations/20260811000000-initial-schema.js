/**
 * Migration inicial — materializa o schema que o `sequelize.sync()` produz hoje.
 *
 * Esta migration é uma fotografia fiel do estado atual: mesmas colunas, mesmos
 * tipos, mesmos ENUM, mesmas chaves estrangeiras (incluindo as ações ON DELETE
 * que o Sequelize gera) e APENAS os quatro índices que já existiam. Índices
 * espaciais GiST, índices compostos e constraints novas ficam para migrations
 * posteriores — misturá-los aqui tornaria impossível distinguir "o que já era"
 * de "o que mudámos".
 *
 * Fidelidade verificada por diff de `pg_dump --schema-only` entre uma base de
 * dados criada por sync() e outra criada por esta migration (ver MIGRATIONS.md).
 */

const TABLES = ['alerts', 'tracking_points', 'sessions', 'safe_zones', 'fins', 'users']

// Os tipos ENUM sobrevivem ao DROP TABLE e têm de ser largados à mão, senão
// um ciclo `migrate:undo` → `migrate` rebenta com "type ... already exists".
const ENUM_TYPES = ['enum_users_role', 'enum_fins_status', 'enum_sessions_status', 'enum_alerts_type']

export async function up({ context: { queryInterface, Sequelize } }) {
  // PostGIS antes de tudo — as colunas geometry dependem dele.
  await queryInterface.sequelize.query('CREATE EXTENSION IF NOT EXISTS postgis;')

  await queryInterface.createTable('users', {
    id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
    name: { type: Sequelize.STRING, allowNull: false },
    email: { type: Sequelize.STRING, allowNull: false },
    password: { type: Sequelize.STRING, allowNull: false },
    phone: { type: Sequelize.STRING },
    role: { type: Sequelize.ENUM('user', 'lifeguard', 'admin'), defaultValue: 'user' },
    emergency_contact_name: { type: Sequelize.STRING },
    emergency_contact_phone: { type: Sequelize.STRING },
    emergency_contact_email: { type: Sequelize.STRING },
    notifications_enabled: { type: Sequelize.BOOLEAN, defaultValue: true },
    is_active: { type: Sequelize.BOOLEAN, defaultValue: true },
    is_approved: {
      type: Sequelize.BOOLEAN,
      defaultValue: true,
      comment: 'Contas lifeguard nascem false e precisam de aprovação de um admin',
    },
    created_at: { type: Sequelize.DATE, allowNull: false },
    updated_at: { type: Sequelize.DATE, allowNull: false },
  })

  await queryInterface.createTable('fins', {
    id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
    fin_uid: {
      type: Sequelize.STRING,
      allowNull: false,
      comment: 'Hardware UID burned into the fin device',
    },
    user_id: {
      type: Sequelize.INTEGER,
      allowNull: true,
      references: { model: 'users', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'SET NULL',
      comment: 'NULL means the fin is not paired to any user',
    },
    name: { type: Sequelize.STRING, comment: 'User-given name, e.g. "A minha quilha azul"' },
    status: { type: Sequelize.ENUM('active', 'inactive', 'maintenance'), defaultValue: 'active' },
    battery_level: { type: Sequelize.INTEGER, comment: 'Last known battery percentage (0-100)' },
    last_seen_at: { type: Sequelize.DATE },
    created_at: { type: Sequelize.DATE, allowNull: false },
    updated_at: { type: Sequelize.DATE, allowNull: false },
  })

  await queryInterface.createTable('safe_zones', {
    id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
    user_id: {
      type: Sequelize.INTEGER,
      allowNull: true,
      references: { model: 'users', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'SET NULL',
      comment: 'Creator of this safe zone. NULL = system/global zone (shared by all users)',
    },
    name: { type: Sequelize.STRING, allowNull: false },
    description: { type: Sequelize.TEXT },
    geometry: {
      type: Sequelize.GEOMETRY('POLYGON', 4326),
      allowNull: false,
      comment: 'PostGIS polygon defining the safe zone boundary',
    },
    is_active: { type: Sequelize.BOOLEAN, defaultValue: true },
    alerts_enabled: { type: Sequelize.BOOLEAN, defaultValue: true },
    alert_push: { type: Sequelize.BOOLEAN, defaultValue: true },
    alert_email: { type: Sequelize.BOOLEAN, defaultValue: true },
    alert_sms: { type: Sequelize.BOOLEAN, defaultValue: false },
    created_at: { type: Sequelize.DATE, allowNull: false },
    updated_at: { type: Sequelize.DATE, allowNull: false },
  })

  await queryInterface.createTable('sessions', {
    id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
    user_id: {
      type: Sequelize.INTEGER,
      allowNull: false,
      references: { model: 'users', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'CASCADE',
    },
    fin_id: {
      type: Sequelize.INTEGER,
      allowNull: false,
      references: { model: 'fins', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'CASCADE',
    },
    safe_zone_id: {
      type: Sequelize.INTEGER,
      allowNull: true,
      references: { model: 'safe_zones', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'SET NULL',
    },
    start_time: { type: Sequelize.DATE, allowNull: false },
    end_time: { type: Sequelize.DATE },
    status: { type: Sequelize.ENUM('active', 'completed', 'paused'), defaultValue: 'active' },
    start_location: {
      type: Sequelize.GEOMETRY('POINT', 4326),
      comment: 'PostGIS point where session started',
    },
    total_distance: { type: Sequelize.FLOAT, defaultValue: 0, comment: 'Total distance in meters' },
    max_speed: { type: Sequelize.FLOAT, defaultValue: 0, comment: 'Max speed in km/h' },
    avg_speed: { type: Sequelize.FLOAT, defaultValue: 0, comment: 'Average speed in km/h' },
    waves_caught: { type: Sequelize.INTEGER, defaultValue: 0 },
    notes: { type: Sequelize.TEXT },
    weather_temp: { type: Sequelize.FLOAT, comment: 'Temperature in °C at session end' },
    weather_wind_speed: { type: Sequelize.FLOAT, comment: 'Wind speed in km/h at session end' },
    weather_wind_dir: { type: Sequelize.FLOAT, comment: 'Wind direction in degrees at session end' },
    weather_wave_height: { type: Sequelize.FLOAT, comment: 'Wave height in metres at session end' },
    weather_swell_height: { type: Sequelize.FLOAT, comment: 'Swell height in metres at session end' },
    created_at: { type: Sequelize.DATE, allowNull: false },
    updated_at: { type: Sequelize.DATE, allowNull: false },
  })

  await queryInterface.createTable('tracking_points', {
    id: { type: Sequelize.BIGINT, primaryKey: true, autoIncrement: true, allowNull: false },
    session_id: {
      type: Sequelize.INTEGER,
      allowNull: false,
      references: { model: 'sessions', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'CASCADE',
    },
    location: { type: Sequelize.GEOMETRY('POINT', 4326), allowNull: false },
    speed: { type: Sequelize.FLOAT, comment: 'Speed in km/h' },
    altitude: { type: Sequelize.FLOAT, comment: 'Altitude in meters' },
    recorded_at: { type: Sequelize.DATE, allowNull: false, comment: 'Timestamp from GPS module' },
    // O modelo tem `updatedAt: false` — esta tabela só regista created_at.
    created_at: { type: Sequelize.DATE, allowNull: false },
  })

  await queryInterface.createTable('alerts', {
    id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
    session_id: {
      type: Sequelize.INTEGER,
      references: { model: 'sessions', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'CASCADE',
    },
    user_id: {
      type: Sequelize.INTEGER,
      allowNull: false,
      references: { model: 'users', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'CASCADE',
    },
    safe_zone_id: {
      type: Sequelize.INTEGER,
      references: { model: 'safe_zones', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'CASCADE',
    },
    type: {
      type: Sequelize.ENUM('zone_exit', 'zone_enter', 'device_disconnect', 'low_battery', 'sos'),
      allowNull: false,
    },
    message: { type: Sequelize.TEXT, allowNull: false },
    location: { type: Sequelize.GEOMETRY('POINT', 4326) },
    is_read: { type: Sequelize.BOOLEAN, defaultValue: false },
    notified_at: { type: Sequelize.DATE },
    created_at: { type: Sequelize.DATE, allowNull: false },
    updated_at: { type: Sequelize.DATE, allowNull: false },
  })

  // Apenas os índices que o sync() já criava (declarados nos modelos).
  await queryInterface.addIndex('users', ['email'], { name: 'users_email', unique: true })
  await queryInterface.addIndex('fins', ['fin_uid'], { name: 'fins_fin_uid', unique: true })
  await queryInterface.addIndex('tracking_points', ['session_id'], { name: 'tracking_points_session_id' })
  await queryInterface.addIndex('tracking_points', ['recorded_at'], { name: 'tracking_points_recorded_at' })
}

export async function down({ context: { queryInterface } }) {
  for (const table of TABLES) {
    await queryInterface.dropTable(table)
  }
  // Depois das tabelas: nada mais depende destes tipos.
  for (const type of ENUM_TYPES) {
    await queryInterface.sequelize.query(`DROP TYPE IF EXISTS "${type}";`)
  }
}
