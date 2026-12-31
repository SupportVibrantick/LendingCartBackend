const DEFAULT_RETENTION_DAYS = 90;

function getDeletedBrokerRetentionDays() {
  const raw = Number(process.env.DELETED_BROKER_RETENTION_DAYS);
  if (Number.isFinite(raw) && raw >= 1) return Math.floor(raw);
  return DEFAULT_RETENTION_DAYS;
}

function getRestoreUntil(deletedAt, now = new Date()) {
  if (!deletedAt) return null;
  const days = getDeletedBrokerRetentionDays();
  const restoreUntil = new Date(
    new Date(deletedAt).getTime() + days * 24 * 60 * 60 * 1000,
  );
  const msLeft = restoreUntil.getTime() - now.getTime();
  const daysUntilRestoreEnds = Math.max(
    0,
    Math.ceil(msLeft / (24 * 60 * 60 * 1000)),
  );
  return { restoreUntil, daysUntilRestoreEnds, retentionDays: days };
}

function isWithinBrokerRestoreWindow(deletedAt, now = new Date()) {
  const info = getRestoreUntil(deletedAt, now);
  if (!info) return false;
  return info.restoreUntil.getTime() >= now.getTime();
}

module.exports = {
  getDeletedBrokerRetentionDays,
  getRestoreUntil,
  isWithinBrokerRestoreWindow,
};
