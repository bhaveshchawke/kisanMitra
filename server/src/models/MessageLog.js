import mongoose from 'mongoose';

const messageLogSchema = new mongoose.Schema({
  farmerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Farmer',
    required: true,
    index: true,
  },
  direction: {
    type: String,
    enum: ['incoming', 'outgoing'],
    required: true,
  },
  messageType: {
    type: String,
    enum: ['text', 'image', 'audio', 'location', 'interactive', 'template'],
    default: 'text',
  },
  content: {
    type: String,
    default: '',
  },
  mediaUrl: {
    type: String,
    default: '',
  },
  timestamp: {
    type: Date,
    default: Date.now,
  },
});

export default mongoose.model('MessageLog', messageLogSchema);
