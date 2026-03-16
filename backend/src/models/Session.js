import mongoose from 'mongoose'

const sessionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    finId: {
      type: String,
      required: true,
      description: 'Unique identifier for the fin device',
    },
    startTime: {
      type: Date,
      required: true,
    },
    endTime: {
      type: Date,
    },
    status: {
      type: String,
      enum: ['active', 'completed', 'paused'],
      default: 'active',
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number], // [longitude, latitude]
      },
    },
    safeZoneId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'SafeZone',
    },
    metrics: {
      totalDistance: {
        type: Number,
        default: 0,
        unit: 'meters',
      },
      maxSpeed: {
        type: Number,
        default: 0,
        unit: 'km/h',
      },
      averageSpeed: {
        type: Number,
        default: 0,
        unit: 'km/h',
      },
      timeInMotion: {
        type: Number,
        default: 0,
        unit: 'seconds',
      },
      timeStationary: {
        type: Number,
        default: 0,
        unit: 'seconds',
      },
      wavesCaught: {
        type: Number,
        default: 0,
      },
    },
    trackingPoints: [
      {
        timestamp: Date,
        latitude: Number,
        longitude: Number,
        speed: Number,
        altitude: Number,
      },
    ],
    alerts: [
      {
        type: {
          type: String,
          enum: ['zone_exit', 'device_disconnect', 'low_battery'],
        },
        timestamp: Date,
        message: String,
      },
    ],
    notes: String,
  },
  {
    timestamps: true,
  }
)

// Create geospatial index for location queries
sessionSchema.index({ location: '2dsphere' })

export default mongoose.model('Session', sessionSchema)
