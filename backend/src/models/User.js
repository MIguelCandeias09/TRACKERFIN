import mongoose from 'mongoose'

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: true,
      minlength: 6,
    },
    phone: {
      type: String,
      trim: true,
    },
    profileImage: {
      type: String,
    },
    emergencyContact: {
      name: String,
      phone: String,
      email: String,
    },
    preferences: {
      notificationsEnabled: {
        type: Boolean,
        default: true,
      },
      sharePerformanceData: {
        type: Boolean,
        default: false,
      },
    },
    role: {
      type: String,
      enum: ['user', 'lifeguard', 'admin'],
      default: 'user',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
)

// Hash password before saving (implement in service)
// userSchema.pre('save', async function(next) { ... })

export default mongoose.model('User', userSchema)
