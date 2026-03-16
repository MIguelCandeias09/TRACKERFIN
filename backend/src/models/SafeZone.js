import mongoose from 'mongoose'

const safeZoneSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    description: String,
    center: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number], // [longitude, latitude]
        required: true,
      },
    },
    radius: {
      type: Number,
      required: true,
      unit: 'meters',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    alertsEnabled: {
      type: Boolean,
      default: true,
    },
    alertChannels: {
      push: { type: Boolean, default: true },
      email: { type: Boolean, default: true },
      sms: { type: Boolean, default: false },
    },
  },
  {
    timestamps: true,
  }
)

// Create geospatial index for zone queries
safeZoneSchema.index({ center: '2dsphere' })

export default mongoose.model('SafeZone', safeZoneSchema)
