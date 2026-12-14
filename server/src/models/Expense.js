import mongoose from 'mongoose';

const expenseSchema = new mongoose.Schema(
  {
    farmerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Farmer',
      required: true,
      index: true,
    },
    category: {
      type: String,
      enum: ['dawai', 'khad', 'beej', 'mazdoori', 'sinchai', 'other'],
      default: 'other',
    },
    amountInr: {
      type: Number,
      required: true,
      min: 1,
    },
    cropName: {
      type: String,
      default: 'General',
      trim: true,
    },
    note: {
      type: String,
      default: '',
      trim: true,
    },
    recordedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

expenseSchema.index({ farmerId: 1, recordedAt: -1 });

export default mongoose.model('Expense', expenseSchema);
