import {
  completeHandover,
  getCaseById,
  getCustodyTimeline,
  listCases,
  recordCustodyTransfer,
  updateCase,
} from '../services/cases.service.js';

export async function getCases(req, res, next) {
  try {
    const cases = await listCases({
      status: req.query.status,
      assignedToId: req.query.assignedToId,
    });

    return res.json({
      success: true,
      cases,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getCase(req, res, next) {
  try {
    const recoveryCase = await getCaseById(req.params.id);
    return res.json({
      success: true,
      case: recoveryCase,
    });
  } catch (err) {
    return next(err);
  }
}

export async function patchCase(req, res, next) {
  try {
    const recoveryCase = await updateCase({
      id: req.params.id,
      user: req.user,
      data: req.body,
      ipAddress: req.ip || null,
    });

    return res.json({
      success: true,
      case: recoveryCase,
    });
  } catch (err) {
    return next(err);
  }
}

export async function transferCustody(req, res, next) {
  try {
    const record = await recordCustodyTransfer({
      foundItemId: req.params.foundItemId,
      user: req.user,
      storageLocation: req.body.storageLocation,
      toUserId: req.body.toUserId,
      notes: req.body.notes,
      ipAddress: req.ip || null,
    });

    return res.status(201).json({
      success: true,
      custodyRecord: record,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getFoundItemCustody(req, res, next) {
  try {
    const records = await getCustodyTimeline(req.params.foundItemId);
    return res.json({
      success: true,
      custodyRecords: records,
    });
  } catch (err) {
    return next(err);
  }
}

export async function finalizeHandover(req, res, next) {
  try {
    const recoveryCase = await completeHandover({
      caseId: req.params.caseId,
      user: req.user,
      handoverPin: req.body.handoverPin,
      idDocumentVerified: req.body.idDocumentVerified,
      idDocumentType: req.body.idDocumentType,
      idLast4: req.body.idLast4,
      handoverNotes: req.body.handoverNotes,
      ipAddress: req.ip || null,
    });

    return res.json({
      success: true,
      case: recoveryCase,
    });
  } catch (err) {
    return next(err);
  }
}
