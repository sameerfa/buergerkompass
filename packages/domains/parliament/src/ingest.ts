// Daily: archive new protocol PDFs, then read the results of protocols not parsed by the current parser.
import { createHash } from "node:crypto"
import { eq, inArray, lt } from "drizzle-orm"
import { db } from "@workspace/db"
import { fetchText, fetchWithRetry } from "@workspace/db/http"
import { track } from "@workspace/db/ops"

import { findProtocolLinks, PROTOCOLS_PAGE, TERM } from "./discover"
import { PARSER_VERSION, readProtocol } from "./protocol"
import { protocols, results } from "./schema"

export async function archiveProtocols() {
  return track("parliament:protocols", async () => {
    const links = findProtocolLinks(await fetchText(PROTOCOLS_PAGE))
    if (!links.length) throw new Error("no protocol links found on the page (layout changed?)")
    const known = new Set(
      (await db().select({ id: protocols.id }).from(protocols).where(inArray(protocols.id, links.map((l) => l.url)))).map((r) => r.id)
    )
    let n = 0
    for (const l of links) {
      if (known.has(l.url)) continue
      const res = await fetchWithRetry(l.url, {}, 3, 60_000)
      if (!res.ok) throw new Error(`${res.status} for ${l.url}`)
      const pdf = Buffer.from(await res.arrayBuffer())
      if (pdf.subarray(0, 4).toString() !== "%PDF") throw new Error(`not a PDF: ${l.url}`)
      await db()
        .insert(protocols)
        .values({ id: l.url, term: TERM, session: l.session, sittingOn: l.sittingOn, sha256: createHash("sha256").update(pdf).digest("hex"), pdf })
        .onConflictDoNothing()
      n++
    }
    return n
  })
}

/** Reads every protocol the current parser hasn't read yet. Replaces that protocol's results as a whole. */
export async function parseProtocols() {
  return track("parliament:results", async () => {
    const todo = await db().select().from(protocols).where(lt(protocols.parserVersion, PARSER_VERSION)).limit(10)
    let n = 0
    const weak: string[] = []
    for (const p of todo) {
      const rows = await readProtocol(new Uint8Array(p.pdf))
      await db().transaction(async (tx) => {
        await tx.delete(results).where(eq(results.protocolId, p.id))
        if (rows.length)
          await tx.insert(results).values(
            rows.map((r, i) => ({ ...r, id: `${p.id}#${i}`, protocolId: p.id, seq: i }))
          )
        await tx
          .update(protocols)
          .set({ parsedAt: new Date(), parserVersion: PARSER_VERSION, items: rows.length, understood: rows.filter((r) => r.understood).length })
          .where(eq(protocols.id, p.id))
      })
      n += rows.length
      const understood = rows.filter((r) => r.understood).length
      if (!rows.length || understood / rows.length < 0.9) weak.push(`Sitzung ${p.session}: ${understood}/${rows.length}`)
    }
    // Saved anyway; the error in ops.source_runs is the signal to look at the protocol (layout change?).
    if (weak.length) throw new Error(`under 90 % understood: ${weak.join(", ")}`)
    return n
  })
}
