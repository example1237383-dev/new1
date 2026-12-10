import mongoose from 'mongoose';
import { dedupeKey } from './keys.js';

const { Schema, model, models } = mongoose;

const userSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, index: true, lowercase: true },
    name: { type: String, default: '' },
    passwordHash: { type: String, required: true },
    profile: {
      studentId: { type: String, default: '' },
      registrationNumber: { type: String, default: '' },
      department: { type: String, default: '' },
      course: { type: String, default: '' },
      semester: { type: String, default: '' },
      section: { type: String, default: '' },
      batch: { type: String, default: '' },
      lmsUrl: { type: String, default: '' },
    },
    settings: {
      syncIntervalMinutes: { type: Number, default: 15 },
      attendanceThreshold: { type: Number, default: 75 },
      autoSync: { type: Boolean, default: true },
      theme: { type: String, default: 'dark' },
    },
    linkTokenHash: { type: String, default: null, index: true },
    lastSyncAt: { type: Date, default: null },
    lastSyncStatus: { type: String, default: null },
    lastSyncSource: { type: String, default: null },
    lastSyncMessage: { type: String, default: null },
  },
  { timestamps: true },
);

const attendanceSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    dedupeKey: { type: String, required: true },
    kind: { type: String, enum: ['session', 'aggregate'], default: 'session' },
    subjectCode: { type: String, default: '' },
    subjectName: { type: String, default: '' },
    semester: { type: String, default: '' },
    faculty: { type: String, default: '' },
    date: { type: String, default: null },
    status: { type: String, default: null },
    totalClasses: { type: Number, default: 0 },
    attendedClasses: { type: Number, default: 0 },
    source: { type: String, default: 'manual' },
    lmsRecordId: { type: String, default: null },
    syncedAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);
attendanceSchema.index({ userId: 1, dedupeKey: 1 }, { unique: true });

const syncLogSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    status: { type: String, default: 'success' },
    source: { type: String, default: 'manual' },
    inserted: { type: Number, default: 0 },
    updated: { type: Number, default: 0 },
    message: { type: String, default: '' },
  },
  { timestamps: true },
);

const UserModel = models.User || model('User', userSchema);
const AttendanceModel = models.Attendance || model('Attendance', attendanceSchema);
const SyncLogModel = models.SyncLog || model('SyncLog', syncLogSchema);

function toUser(doc) {
  if (!doc) return null;
  const plain = doc.toObject ? doc.toObject() : doc;
  return {
    ...plain,
    id: String(plain._id),
    _id: undefined,
    passwordHash: plain.passwordHash,
  };
}

export async function createMongoStore(uri) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });

  return {
    driver: 'mongo',
    async health() {
      return { driver: 'mongo', ok: mongoose.connection.readyState === 1 };
    },

    async createUser(doc) {
      const created = await UserModel.create({
        email: String(doc.email || '').toLowerCase(),
        name: doc.name || '',
        passwordHash: doc.passwordHash,
        profile: doc.profile || {},
        settings: doc.settings || {},
      });
      return toUser(created);
    },
    async findUserByEmail(email) {
      return toUser(await UserModel.findOne({ email: String(email || '').toLowerCase() }));
    },
    async findUserById(id) {
      if (!mongoose.isValidObjectId(id)) return null;
      return toUser(await UserModel.findById(id));
    },
    async findUserByLinkTokenHash(hash) {
      if (!hash) return null;
      return toUser(await UserModel.findOne({ linkTokenHash: hash }));
    },
    async updateUser(id, patch) {
      if (!mongoose.isValidObjectId(id)) return null;
      const update = { ...patch };
      if (patch.profile) update.profile = patch.profile;
      if (patch.settings) update.settings = patch.settings;
      return toUser(await UserModel.findByIdAndUpdate(id, update, { new: true }));
    },
    async countUsers() {
      return UserModel.countDocuments();
    },

    async upsertAttendance(userId, records) {
      if (!records.length) return { inserted: 0, updated: 0 };
      const stamp = new Date();
      const operations = records.map((record) => {
        const key = dedupeKey(record);
        const { id, userId: _ignored, dedupeKey: _ignoredKey, createdAt, updatedAt, _id, ...rest } = record;
        return {
          updateOne: {
            filter: { userId, dedupeKey: key },
            update: {
              $set: {
                ...rest,
                userId,
                dedupeKey: key,
                syncedAt: record.syncedAt ? new Date(record.syncedAt) : stamp,
              },
            },
            upsert: true,
          },
        };
      });
      const result = await AttendanceModel.bulkWrite(operations, { ordered: false });
      return {
        inserted: result.upsertedCount || 0,
        updated: result.matchedCount || 0,
      };
    },
    async allAttendance(userId) {
      const docs = await AttendanceModel.find({ userId }).lean();
      return docs.map((doc) => ({ ...doc, id: String(doc._id), _id: undefined }));
    },
    async countAttendance(userId) {
      return AttendanceModel.countDocuments({ userId });
    },
    async deleteAttendance(userId, { source = null } = {}) {
      const filter = { userId };
      if (source) filter.source = source;
      const result = await AttendanceModel.deleteMany(filter);
      return result.deletedCount || 0;
    },
    async replaceSource(userId, source, records) {
      await AttendanceModel.deleteMany({ userId, source });
      return this.upsertAttendance(
        userId,
        records.map((record) => ({ ...record, source })),
      );
    },

    async addSyncLog(entry) {
      const log = await SyncLogModel.create(entry);
      return log.toObject();
    },
    async listSyncLogs(userId, limit = 20) {
      const docs = await SyncLogModel.find({ userId }).sort({ createdAt: -1 }).limit(limit).lean();
      return docs.map((doc) => ({ ...doc, id: String(doc._id) }));
    },

    async flush() {
      return undefined;
    },
  };
}
