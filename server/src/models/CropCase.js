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
    },
  },
  { _id: false }
);

const cropCaseSchema = new mongoose.Schema(
  {
    farmerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Farmer',
      required: true,
      index: true,
    },
    imageUrl: {
      type: String,
      default: '',
    },
    followUpImageUrl: {
      type: String,
      default: '',
    },
    originalMediaId: {
      type: String,
      default: '',
    },
    cropName: {
      type: String,
      default: 'Unknown Crop',
      trim: true,
    },
    diseaseName: {
      type: String,
      default: 'Under Review',
      trim: true,
    },
    severity: {
      type: String,
      enum: ['low', 'medium', 'high', 'unknown'],
      default: 'unknown',
    },
    confidenceScore: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },
    symptomsSummary: {
      type: String,
      default: '',
    },
    crossCheckQuestion: {
      type: String,
      default: '',
    },
    organicRemedy: {
      type: String,
      default: '',
    },
    chemicalRemedy: {
      type: String,
      default: '',
    },
    dosagePerAcre: {
      type: String,
      default: '',
    },
    dosagePerAcreMl: {
      type: Number,
      default: 200,
    },
    estimatedCostPerAcreInr: {
      type: String,
      default: '250-450',
    },
    weatherSnapshot: {
      rainProbabilityNext48h: { type: Number, default: null },
      windSpeedMax: { type: Number, default: null },
      safeToSpray: { type: Boolean, default: null },
      advisoryText: { type: String, default: '' },
    },
    landSizeInAcres: {
      type: Number,
      default: null,
    },
    calculatedDosageText: {
      type: String,
      default: '',
    },
    status: {
      type: String,
      enum: ['ai_resolved', 'needs_expert', 'expert_resolved', 'followed_up'],
      default: 'ai_resolved',
      index: true,
    },
    expertReply: {
      type: String,
      default: '',
    },
    expertRepliedAt: {
      type: Date,
      default: null,
    },
    location: {
      type: geoPointSchema,
      default: undefined,
    },
    regionLabel: {
      type: String,
      default: '',
    },
    outbreakClusterFlagged: {
      type: Boolean,
      default: false,
    },
    nextFollowUpDate: {
      type: Date,
      default: () => new Date(Date.now() + 4 * 24 * 60 * 60 * 1000),
    },
    followUpSent: {
      type: Boolean,
      default: false,
    },
    recoverySummary: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

cropCaseSchema.index({ location: '2dsphere' }, { sparse: true });
cropCaseSchema.index({ createdAt: -1 });

export default mongoose.model('CropCase', cropCaseSchema);
