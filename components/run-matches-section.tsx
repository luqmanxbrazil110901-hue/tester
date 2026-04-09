"use client";

import { KeyRound } from "lucide-react";

import type { ApiErrorCode } from "@/lib/api-errors";
import { getErrorLabel, type Dictionary } from "@/lib/i18n";
import type {
  LocaleCode,
  ResolveMatchResult,
  RunDetail,
  RunMatch,
} from "@/lib/types";
import { formatDateTime, formatInteger } from "@/lib/ui-format";

interface MatchState {
  hasMore: boolean;
  items: RunMatch[];
  loading: boolean;
  nextCursor: string | null;
}

export function RunMatchesSection({
  dictionary,
  locale,
  matchesState,
  onLoadMore,
  onResolve,
  resolvedMatches,
  run,
}: Readonly<{
  dictionary: Dictionary;
  locale: LocaleCode;
  matchesState: MatchState | undefined;
  onLoadMore: () => void;
  onResolve: (matchId: string) => void;
  resolvedMatches: Record<
    string,
    {
      errorCode?: ApiErrorCode;
      loading?: boolean;
      value?: ResolveMatchResult;
    }
  >;
  run: RunDetail;
}>) {
  return (
    <section className="matches-panel">
      <div className="panel-heading compact">
        <div>
          <div className="panel-kicker">{dictionary.liveMatches}</div>
          <h3>
            {dictionary.liveMatches} ({formatInteger(locale, run.matchCount, dictionary)})
          </h3>
        </div>
        <div className="status-pill available">
          <KeyRound size={16} />
          <span>{run.seedKeyId ?? dictionary.noData}</span>
        </div>
      </div>

      {!matchesState || matchesState.items.length === 0 ? (
        <div className="empty-state">
          <h3>{dictionary.emptyStateMatchesTitle}</h3>
          <p>{dictionary.emptyStateMatchesBody}</p>
        </div>
      ) : (
        <>
          <div className="cycle-table-shell">
            <table className="cycle-table match-table">
              <thead>
                <tr>
                  <th>{dictionary.discoveredAt}</th>
                  <th>{dictionary.originalAddress}</th>
                  <th>{dictionary.generatedAddress}</th>
                  <th>{dictionary.matchedSuffix}</th>
                  <th>Stream ID</th>
                  <th>{dictionary.round}</th>
                  <th>{dictionary.foundId}</th>
                  <th>{dictionary.privateKey}</th>
                  <th>{dictionary.actions}</th>
                </tr>
              </thead>
              <tbody>
                {matchesState.items.map((match) => {
                  const resolved = resolvedMatches[match.id];

                  return (
                    <tr key={match.id}>
                      <td>{formatDateTime(locale, match.discoveredAt ?? match.createdAt)}</td>
                      <td className="mono">{match.originalAddress}</td>
                      <td className="mono">{match.generatedAddress}</td>
                      <td className="mono">{match.matchedSuffix}</td>
                      <td>{formatInteger(locale, match.streamId, dictionary)}</td>
                      <td>{formatInteger(locale, match.round, dictionary)}</td>
                      <td>{formatInteger(locale, match.foundId, dictionary)}</td>
                      <td className="mono">
                        {resolved?.value?.finalPrivateKeyHex
                          ? resolved.value.finalPrivateKeyHex
                          : resolved?.errorCode
                            ? getErrorLabel(locale, resolved.errorCode as ApiErrorCode)
                            : dictionary.noData}
                      </td>
                      <td>
                        <button
                          className="secondary-button small-button"
                          disabled={resolved?.loading}
                          onClick={() => onResolve(match.id)}
                          type="button"
                        >
                          {resolved?.loading
                            ? dictionary.resolving
                            : dictionary.resolvePrivateKey}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {matchesState.hasMore ? (
            <div className="matches-actions">
              <button
                className="secondary-button small-button"
                disabled={matchesState.loading}
                onClick={onLoadMore}
                type="button"
              >
                {matchesState.loading ? dictionary.loading : dictionary.loadOlder}
              </button>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}
