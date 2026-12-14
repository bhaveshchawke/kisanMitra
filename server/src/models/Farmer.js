import mongoose from 'mongoose';

const geoPointSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['Point'],
      default: 'Point',
    },
    coordinates: {
      type: [Number],
      validate: {
        validator: (coords) =>
          !coords || (Array.isArray(coords) && coords.length === 2),
        message: 'GeoJSON coordinates must be [longitude, latitude].',
      },
    },
  },
  { _id: false }
);

const farmerSchema = new mongoose.Schema(
  {
    phone: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    name: {
      type: String,
      default: 'Kisan Mitr',
      trim: true,
    },
    preferredLanguage: {
      type: String,
      enum: ['hi', 'hinglish', 'en'],
      default: 'hinglish',
    },
    conversationState: {
      type: String,
      enum: [
        'IDLE',
        'AWAITING_LOCATION',
        'AWAITING_LAND_SIZE',
        'AWAITING_FOLLOWUP_PHOTO',
      ],
      default: 'IDLE',
    },
    activeCaseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CropCase',
      default: null,
    },
    location: {
      type: geoPointSchema,
      default: undefined,
    },
    villageOrDistrict: {
      type: String,
      default: '',
      trim: true,
    },
  },
  { timestamps: true }
);

farmerSchema.index({ location: '2dsphere' }, { sparse: true });

export default mongoose.model('Farmer', farmerSchema);
