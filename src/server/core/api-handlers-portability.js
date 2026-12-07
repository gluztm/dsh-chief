/**
 * api-handlers-portability.js
 *
 * HTTP request handlers for DSH Chief v2.5.0 three-domain observability,
 * AI snapshot, `.chief-bundle.zip` export/preview/import, and rollback recovery.
 */

import {
  buildDiagnosticsSnapshot,
  exportChiefBundle,
  previewChiefBundleImport,
  executeChiefBundleImport,
  listBundleRollbacks,
  restoreBundleRollback,
} from '../extensions/portability-bundle.js'
import { HUMAN_BOUNDS_CONFIRM_TOKEN } from '../safety/index.js'

export async function handleDiagnosticsSnapshot(ctx, req, res) {
  if (!ctx.requirePost(req, res)) return
  let body = {}
  try {
    body = await ctx.readBody(req)
  } catch (err) {
    ctx.sendJson(res, 400, { ok: false, error: '请求体无效: ' + (err && err.message ? err.message : err) })
    return
  }
  try {
    const result = buildDiagnosticsSnapshot(ctx.deps, {
      sessionId: body.session || body.sessionId || '',
      scopes: Array.isArray(body.scopes) ? body.scopes : undefined,
      maxTokens: Number(body.maxTokens) || 1200,
      auditLimit: body.auditLimit || 200,
    })
    ctx.sendJson(res, 200, { ...result, rollbacks: listBundleRollbacks() })
  } catch (err) {
    ctx.sendJson(res, 500, { ok: false, error: err && err.message ? err.message : String(err) })
  }
}

export async function handleBundleExport(ctx, req, res) {
  if (!ctx.requirePost(req, res)) return
  let body = {}
  try {
    body = await ctx.readBody(req)
  } catch (err) {
    ctx.sendJson(res, 400, { ok: false, error: '请求体无效: ' + (err && err.message ? err.message : err) })
    return
  }
  try {
    const result = exportChiefBundle(ctx.deps, {
      mode: body.mode === 'diagnostics' ? 'diagnostics' : 'full',
      scopes: Array.isArray(body.scopes) ? body.scopes : undefined,
      sessionId: body.session || body.sessionId || '',
      auditLimit: body.auditLimit || 200,
    })
    ctx.sendJson(res, 200, result)
  } catch (err) {
    ctx.sendJson(res, 500, { ok: false, error: err && err.message ? err.message : String(err) })
  }
}

export async function handleBundlePreviewImport(ctx, req, res) {
  if (!ctx.requirePost(req, res)) return
  let body = {}
  try {
    body = await ctx.readBody(req)
  } catch (err) {
    ctx.sendJson(res, 400, { ok: false, error: '请求体无效: ' + (err && err.message ? err.message : err) })
    return
  }
  try {
    const preview = previewChiefBundleImport(ctx.deps, {
      base64: body.base64 || '',
      configMode: body.configMode || 'overwrite',
      vaultMode: body.vaultMode || 'merge',
      selectedScopes: Array.isArray(body.selectedScopes) ? body.selectedScopes : undefined,
    })
    ctx.sendJson(res, 200, preview)
  } catch (err) {
    ctx.sendJson(res, 400, { ok: false, error: err && err.message ? err.message : String(err) })
  }
}

export async function handleBundleImport(ctx, req, res) {
  if (!ctx.requirePost(req, res)) return
  let body = {}
  try {
    body = await ctx.readBody(req)
  } catch (err) {
    ctx.sendJson(res, 400, { ok: false, error: '请求体无效: ' + (err && err.message ? err.message : err) })
    return
  }
  try {
    const confirmSecurityChanges = body.confirmSecurityChanges === true
    const byHumanUi = body._byUserClick === true || body._fromUiPanel === true
    const result = executeChiefBundleImport(ctx.deps, {
      base64: body.base64 || '',
      configMode: body.configMode || 'overwrite',
      vaultMode: body.vaultMode || 'merge',
      selectedScopes: Array.isArray(body.selectedScopes) ? body.selectedScopes : undefined,
      confirmSecurityChanges,
      securityConfirmToken: confirmSecurityChanges && byHumanUi ? HUMAN_BOUNDS_CONFIRM_TOKEN : '',
    })
    const status = result.ok ? 200 : (result.status || 400)
    ctx.sendJson(res, status, result)
  } catch (err) {
    ctx.sendJson(res, 400, { ok: false, error: err && err.message ? err.message : String(err) })
  }
}

export async function handleBundleRollback(ctx, req, res) {
  if (!ctx.requirePost(req, res)) return
  let body = {}
  try {
    body = await ctx.readBody(req)
  } catch (err) {
    ctx.sendJson(res, 400, { ok: false, error: '请求体无效: ' + (err && err.message ? err.message : err) })
    return
  }
  try {
    if (body.action === 'list') {
      ctx.sendJson(res, 200, { ok: true, rollbacks: listBundleRollbacks() })
      return
    }
    const result = restoreBundleRollback(ctx.deps, {
      rollbackId: typeof body.rollbackId === 'string' ? body.rollbackId.trim() : '',
    })
    ctx.sendJson(res, result.ok ? 200 : (result.status || 400), result)
  } catch (err) {
    ctx.sendJson(res, 500, { ok: false, error: err && err.message ? err.message : String(err) })
  }
}
