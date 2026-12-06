import {
  askVerificationQuestion,
  decideClaim,
  getClaimByIdForUser,
  listClaimsForUser,
  submitClaim,
  submitVerificationResponse,
} from '../services/claims.service.js';

export async function createClaim(req, res, next) {
  try {
    const claim = await submitClaim({
      user: req.user,
      matchId: req.body.matchId,
      claimantStatement: req.body.claimantStatement,
      ipAddress: req.ip || null,
    });

    return res.status(201).json({
      success: true,
      claim,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getClaims(req, res, next) {
  try {
    const claims = await listClaimsForUser(req.user, {
      status: req.query.status,
      multiClaimOnly: req.query.multiClaimOnly,
    });

    return res.json({
      success: true,
      claims,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getClaim(req, res, next) {
  try {
    const claim = await getClaimByIdForUser({
      id: req.params.id,
      user: req.user,
    });

    return res.json({
      success: true,
      claim,
    });
  } catch (err) {
    return next(err);
  }
}

export async function createVerificationQuestion(req, res, next) {
  try {
    const claim = await askVerificationQuestion({
      claimId: req.params.id,
      user: req.user,
      question: req.body.question,
      expectedHint: req.body.expectedHint,
      ipAddress: req.ip || null,
    });

    return res.status(201).json({
      success: true,
      claim,
    });
  } catch (err) {
    return next(err);
  }
}

export async function createVerificationResponse(req, res, next) {
  try {
    const claim = await submitVerificationResponse({
      claimId: req.params.id,
      user: req.user,
      questionId: req.body.questionId,
      answer: req.body.answer,
      ipAddress: req.ip || null,
    });

    return res.status(201).json({
      success: true,
      claim,
    });
  } catch (err) {
    return next(err);
  }
}

export async function decideOnClaim(req, res, next) {
  try {
    const result = await decideClaim({
      claimId: req.params.id,
      user: req.user,
      status: req.body.status,
      decisionNotes: req.body.decisionNotes,
      rejectionReason: req.body.rejectionReason,
      ipAddress: req.ip || null,
    });

    return res.json({
      success: true,
      ...result,
    });
  } catch (err) {
    return next(err);
  }
}
