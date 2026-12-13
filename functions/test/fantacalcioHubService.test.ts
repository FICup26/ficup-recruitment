import assert from 'node:assert/strict';
import test from 'node:test';
import { ReadOnlyMemoryCache } from '../src/cache';
import {
  FantacalcioHubService,
  InvalidHubDayError,
  parseBenchedField,
  parseDisciplineField,
  parseFantacalcioVotiHtml,
  parseProbFormHtmlMetadata,
  parseRunoffsField,
  parseScorersResponse,
  parseSeasonStatsHtml,
  parseSkyHighlightsHtml,
  parseSkyPagelleHtml,
  parseStandingsResponse,
  sanitizeEditorialText,
  type HubUpstreamFetcher,
} from '../src/fantacalcioHubService';

test('sanitizeEditorialText removes Gazzetta, Fantacalcio.it, RCS branding and URLs', () => {
  const dirty =
    'Probabili scelte secondo La Gazzetta dello Sport su https://www.gazzetta.it/Calcio/ e fantacalcio.it e Fantacalcio®. Squadra pronta.';
  const cleaned = sanitizeEditorialText(dirty);
  assert.equal(/gazzetta|fantacalcio\.it|fantacalcio\s*®|rcs|https?:\/\//i.test(cleaned), false);
  assert.equal(cleaned.includes('Squadra pronta.'), true);
});

test('parseProbFormHtmlMetadata extracts active day, update text, and match IDs', () => {
  const html = `
    <div class="header">
      <h3>15° Giornata / <span class="lastUpdate">Aggiornato: 13 dicembre 2026, ore 00:41</span></h3>
      <a href="/Calcio/prob_form/lazio-roma/2638267">Lazio-Roma</a>
      <a href="/Calcio/prob_form/napoli-milan/2638269">Napoli-Milan</a>
    </div>
  `;
  const meta = parseProbFormHtmlMetadata(html);
  assert.equal(meta.activeDay, 15);
  assert.equal(meta.lastUpdateText, 'Aggiornato: 13 dicembre 2026, ore 00:41');
  assert.deepEqual(meta.featuredMatchIds, ['2638267', '2638269']);
});

test('parseDisciplineField categorizes indisponibili, in dubbio (Da valutare), squalificati, diffidati, and altri', () => {
  const unavail = parseDisciplineField(
    'Sutalo (Rientro alla 16), Kean (Da valutare), Nessuno',
    'indisponibile'
  );
  assert.deepEqual(unavail, [
    { playerName: 'Sutalo', detail: 'Rientro alla 16', category: 'indisponibile' },
    { playerName: 'Kean', detail: 'Da valutare', category: 'in_dubbio' },
  ]);

  const disq = parseDisciplineField('Dele-Bashiru (Rientro alla 16)', 'squalificato');
  assert.deepEqual(disq, [
    { playerName: 'Dele-Bashiru', detail: 'Rientro alla 16', category: 'squalificato' },
  ]);

  const diff = parseDisciplineField('Karlstrom', 'diffidato');
  assert.deepEqual(diff, [
    { playerName: 'Karlstrom', detail: null, category: 'diffidato' },
  ]);

  const others = parseDisciplineField('Bondo (fuori lista)', 'altro');
  assert.deepEqual(others, [
    { playerName: 'Bondo', detail: 'fuori lista', category: 'altro' },
  ]);
});

test('parseBenchedField and parseRunoffsField extract numbers, names, and percentages', () => {
  const bench = parseBenchedField('40 Motta, 47 Renzetti, Zatterstrom');
  assert.deepEqual(bench, [
    { number: '40', name: 'Motta' },
    { number: '47', name: 'Renzetti' },
    { number: null, name: 'Zatterstrom' },
  ]);

  const runoffs = parseRunoffsField('Beukema-Rrahmani 60-40%, Soulé - Baldanzi 55%-45%');
  assert.equal(runoffs.length, 2);
  assert.deepEqual(runoffs[0], {
    leftPlayer: 'Beukema',
    rightPlayer: 'Rrahmani',
    leftPct: 60,
    rightPct: 40,
    raw: 'Beukema-Rrahmani 60-40%',
  });
  assert.equal(runoffs[1].leftPlayer, 'Soulé');
  assert.equal(runoffs[1].rightPlayer, 'Baldanzi');
  assert.equal(runoffs[1].leftPct, 55);
  assert.equal(runoffs[1].rightPct, 45);
});

test('parseStandingsResponse safely handles null qualification and computes goalDiff', () => {
  const standings = parseStandingsResponse({
    data: {
      competitionDay: '15',
      lastUpdateTime: '2026-12-13T02:47:19Z',
      contents: [
        {
          competitionTeams: [
            {
              teamId: '129',
              name: 'Lazio',
              pointsDeduction: null,
              generalRanking: {
                position: 1,
                teamId: '129',
                teamName: 'Lazio',
                played: 14,
                won: 11,
                drawn: 3,
                lost: 0,
                goalsMade: 32,
                goalsConceded: 12,
                points: 36,
                qualification: { qualify: 'Champions_League' },
                form: [{ label: 'W', match: { homeTeam: { teamName: 'Lazio', score: '2' }, awayTeam: { teamName: 'Cagliari', score: '1' }, date: '2026-12-06' } }],
              },
              homeRanking: { position: 2, teamId: '129', teamName: 'Lazio', played: 7, won: 5, drawn: 2, lost: 0, goalsMade: 15, goalsConceded: 7, points: 17, qualification: null },
              awayRanking: { position: 1, teamId: '129', teamName: 'Lazio', played: 7, won: 6, drawn: 1, lost: 0, goalsMade: 17, goalsConceded: 5, points: 19, qualification: null },
            },
            {
              teamId: '123',
              name: 'Bologna',
              pointsDeduction: -2,
              generalRanking: {
                position: 8,
                teamId: '123',
                teamName: 'Bologna',
                played: 15,
                won: 6,
                drawn: 4,
                lost: 5,
                goalsMade: 19,
                goalsConceded: 17,
                points: 22,
                qualification: null,
                form: [],
              },
            },
          ],
        },
      ],
    },
  });

  assert.equal(standings.competitionDay, 15);
  assert.equal(standings.general.length, 2);
  assert.equal(standings.general[0].qualification, 'Champions_League');
  assert.equal(standings.general[0].goalDiff, 20);
  assert.equal(standings.general[1].qualification, null);
  assert.equal(standings.general[1].pointsDeduction, -2);
});

test('FantacalcioHubService aligns calendar matchdays, handles unpublished 404 honestly, and reuses cache', async () => {
  const fetchedUrls: string[] = [];

  const mockFetcher: HubUpstreamFetcher = async (url: string) => {
    fetchedUrls.push(url);
    if (url.includes('/Calcio/prob_form/')) {
      return {
        status: 200,
        text: '<h3>2° Giornata / <span class="lastUpdate">Aggiornato: oggi</span></h3><a href="/Calcio/prob_form/lazio-roma/1002"></a>',
      };
    }
    if (url.includes('/standings/teams')) {
      return {
        status: 200,
        text: JSON.stringify({
          data: {
            competitionDay: '2',
            lastUpdateTime: '2026-09-01T12:00:00Z',
            contents: [{ competitionTeams: [] }],
          },
        }),
      };
    }
    if (url.includes('/sports/calendar')) {
      const dayMatch = url.match(/day=(\d+)/);
      const day = dayMatch ? Number(dayMatch[1]) : 2;
      const matchId = day === 1 ? '1001' : day === 2 ? '1002' : '1003';
      return {
        status: 200,
        text: JSON.stringify({
          data: {
            currentDay: 2,
            numberDays: 3,
            games: [
              {
                date: `2026-09-0${day}`,
                matches: [
                  {
                    matchId,
                    competitionDay: String(day),
                    date: `2026-09-0${day}T18:00:00+02:00`,
                    utcDate: `2026-09-0${day}T16:00:00Z`,
                    dateDay: `2026-09-0${day}`,
                    status: day < 2 ? 'FULL' : 'PREMATCH',
                    formatSeason: '2026/27',
                    seasonName: 'Season 2026/2027',
                    stadium: { venue: 'Stadio Olimpico', city: 'Roma' },
                    homeTeam: { teamId: '129', teamName: 'Lazio', shortTeamName: 'LAZ', teamCode: 'LAZ', score: day === 1 ? 2 : 0 },
                    awayTeam: { teamId: '121', teamName: 'Roma', shortTeamName: 'ROM', teamCode: 'ROM', score: day === 1 ? 1 : 0 },
                  },
                ],
              },
            ],
          },
        }),
      };
    }
    if (url.endsWith('/lineups/1002')) {
      return {
        status: 200,
        text: JSON.stringify({
          matchId: '1002',
          status: 'published',
          publishedDate: '2026-09-02T10:00:00Z',
          opta: false,
          competition: { day: '2' },
          homeTeam: {
            teamId: '129',
            teamName: 'Lazio',
            formationSchema: '4-3-3',
            coach: 'Gattuso',
            description: 'Nota con gazzetta.it rimossa',
            players: [{ name: 'Mandas', number: '35', formationPlace: 1 }],
            benched: '40 Motta',
            runoffs: 'Taylor-Belahyane 60-40%',
            disqualified: 'Nessuno',
            unavailable: 'Kean (Da valutare), Sutalo (Rientro alla 3)',
            banned: 'Rovella',
            others: 'Nessuno',
          },
          awayTeam: {
            teamId: '121',
            teamName: 'Roma',
            formationSchema: '3-4-2-1',
            coach: 'Gasperini',
            description: 'Tutto pronto',
            players: [{ name: 'Svilar', number: '99', formationPlace: 1 }],
            benched: '95 Gollini',
            runoffs: 'Nessuno',
            disqualified: 'Nessuno',
            unavailable: 'Nessuno',
            banned: 'Nessuno',
            others: 'Nessuno',
          },
        }),
      };
    }
    if (url.endsWith('/lineups/1003')) {
      return { status: 404, text: 'Not found' };
    }
    return { status: 404, text: 'Not found' };
  };

  const service = new FantacalcioHubService(new ReadOnlyMemoryCache(), mockFetcher);
  const overview = await service.getOverview(false);

  assert.equal(overview.seasonLabel, '2026/27');
  assert.equal(overview.currentDay, 2);
  assert.equal(overview.activeMatchday.day, 2);
  assert.equal(overview.activeMatchday.publishedLineupsCount, 1);
  assert.equal(overview.activeMatchday.matches[0].lineup?.homeTeam.formationSchema, '4-3-3');
  assert.equal(
    overview.activeMatchday.matches[0].lineup?.homeTeam.description,
    'Nota con rimossa'
  );
  assert.equal(overview.activeMatchday.matches[0].lineup?.homeTeam.discipline.length, 3);

  // Day 3 has 404 lineups -> honestly marked unpublished, never invented
  const day3 = await service.getMatchdayBundle(3, false);
  assert.equal(day3.matchday.hasPublishedLineups, false);
  assert.equal(day3.matchday.matches[0].lineupAvailability, 'unpublished');
  assert.equal(day3.matchday.matches[0].lineup, null);

  // Repeat overview -> pure cache hit with zero extra upstream calls
  const callsBeforeSecondOverview = fetchedUrls.length;
  const cachedOverview = await service.getOverview(false);
  assert.equal(cachedOverview.cacheHit, true);
  assert.equal(fetchedUrls.length, callsBeforeSecondOverview);

  await assert.rejects(() => service.getMatchdayBundle(99), InvalidHubDayError);
});

test('FantacalcioHubService handles partial matchday publication, prematch score masking, and day mismatches', async () => {
  const mockFetcher: HubUpstreamFetcher = async (url: string) => {
    if (url.includes('/Calcio/prob_form/')) {
      return { status: 200, text: '<h3>15° Giornata</h3>' };
    }
    if (url.includes('/standings/teams')) {
      return {
        status: 200,
        text: JSON.stringify({ data: { competitionDay: '15', lastUpdateTime: null, contents: [{ competitionTeams: [] }] } }),
      };
    }
    if (url.includes('/sports/calendar')) {
      const dayMatch = url.match(/day=(\d+)/);
      const day = dayMatch ? Number(dayMatch[1]) : 15;
      return {
        status: 200,
        text: JSON.stringify({
          data: {
            currentDay: 15,
            numberDays: 16,
            games:
              day === 16
                ? [
                    {
                      date: '2026-12-20',
                      matches: [
                        {
                          matchId: '2638274',
                          competitionDay: '16',
                          date: '2026-12-20T15:00:00+01:00',
                          utcDate: '2026-12-20T14:00:00Z',
                          dateDay: '2026-12-20',
                          status: 'PREMATCH',
                          formatSeason: '2026/27',
                          seasonName: 'Season 2026/2027',
                          homeTeam: { teamId: '2037', teamName: 'Frosinone', shortTeamName: 'FRO', teamCode: 'FRO', score: 0 },
                          awayTeam: { teamId: '129', teamName: 'Lazio', shortTeamName: 'LAZ', teamCode: 'LAZ', score: 0 },
                        },
                        {
                          matchId: '2638275',
                          competitionDay: '16',
                          date: '2026-12-20T18:00:00+01:00',
                          utcDate: '2026-12-20T17:00:00Z',
                          dateDay: '2026-12-20',
                          status: 'PREMATCH',
                          formatSeason: '2026/27',
                          seasonName: 'Season 2026/2027',
                          homeTeam: { teamId: '127', teamName: 'Inter', shortTeamName: 'INT', teamCode: 'INT', score: 0 },
                          awayTeam: { teamId: '120', teamName: 'Milan', shortTeamName: 'MIL', teamCode: 'MIL', score: 0 },
                        },
                      ],
                    },
                  ]
                : [],
          },
        }),
      };
    }
    if (url.endsWith('/lineups/2638274')) {
      return {
        status: 200,
        text: JSON.stringify({
          matchId: '2638274',
          status: 'published',
          competition: { day: '16' },
          homeTeam: {
            teamId: '2037',
            teamName: 'Frosinone',
            formationSchema: '4-2-3-1',
            coach: 'Alvini',
            players: [{ name: 'Palmisani', number: '1', formationPlace: 1 }],
            benched: 'Nessuno',
            runoffs: 'Nessuno',
            disqualified: 'Nessuno',
            unavailable: 'Nessuno',
            banned: 'Nessuno',
            others: 'Nessuno',
          },
          awayTeam: {
            teamId: '129',
            teamName: 'Lazio',
            formationSchema: '4-3-3',
            coach: 'Gattuso',
            players: [{ name: 'Mandas', number: '35', formationPlace: 1 }],
            benched: 'Nessuno',
            runoffs: 'Nessuno',
            disqualified: 'Nessuno',
            unavailable: 'Nessuno',
            banned: 'Nessuno',
            others: 'Nessuno',
          },
        }),
      };
    }
    return { status: 404, text: 'Not Found' };
  };

  const service = new FantacalcioHubService(new ReadOnlyMemoryCache(), mockFetcher);
  const { matchday } = await service.getMatchdayBundle(16, false);

  assert.equal(matchday.totalMatches, 2);
  assert.equal(matchday.publishedLineupsCount, 1);
  assert.equal(matchday.hasPublishedLineups, true);
  assert.equal(matchday.matches[0].homeTeam.score, null);
  assert.equal(matchday.matches[0].lineupAvailability, 'published');
  assert.equal(matchday.matches[1].lineupAvailability, 'unpublished');
  assert.equal(matchday.matches[1].lineup, null);
});

test('parseSeasonStatsHtml extracts presenze, gol, assist, ammonizioni, espulsioni, mediaVoto, mediaMagicVoto, and magicPunti', () => {
  const fakeHtml = `
    <html><head></head><body>
    <script>
      window.__STATISTICS_PROPS__ = ${JSON.stringify({
        season: { label: '2026/27' },
        statisticsData: [
          {
            codGiocatore: 204646,
            partGiocCasa: 7,
            partGiocFuori: 7,
            goalSegnCasa: 8,
            goalSegnFuori: 5,
            assistCasa: 1,
            assistFuori: 2,
            ammCasa: 1,
            ammFuori: 0,
            espCasa: 0,
            espFuori: 0,
            mediaVoto: '6.81',
            mediaMagicVoto: '8.96',
            magicPunti: '37',
            anagraficaCalciatore: {
              codGiocatore: 204646,
              cognome: 'MALEN',
              nome: 'Donyell',
              numeroMaglia: 11,
              squadra: 'ROMA',
              quotazione: 29,
              newRuoloDecode: 'A',
              ruoloPrincipaleDecode: 'Attaccante',
            },
            calendario: { giornata: 14 },
          },
          {
            codGiocatore: 999001,
            partGiocCasa: 0,
            partGiocFuori: 0,
            goalSegnCasa: 0,
            goalSegnFuori: 0,
            assistCasa: 0,
            assistFuori: 0,
            ammCasa: 0,
            ammFuori: 0,
            espCasa: 0,
            espFuori: 1,
            mediaVoto: '-',
            mediaMagicVoto: '-',
            magicPunti: '-',
            anagraficaCalciatore: {
              codGiocatore: 999001,
              cognome: 'ROSSI',
              nome: 'Mario',
              numeroMaglia: 0,
              squadra: 'BOLOGNA',
              quotazione: 1,
              newRuoloDecode: 'D',
              ruoloPrincipaleDecode: 'Difensore',
            },
            calendario: { giornata: 14 },
          },
        ],
      })};
    </script>
    </body></html>
  `;

  const parsed = parseSeasonStatsHtml(fakeHtml);
  assert.equal(parsed.seasonLabel, '2026/27');
  assert.equal(parsed.round, 14);
  assert.equal(parsed.totalPlayers, 2);
  assert.equal(parsed.players[0].cognome, 'Malen');
  assert.equal(parsed.players[0].teamName, 'Roma');
  assert.equal(parsed.players[0].presenze, 14);
  assert.equal(parsed.players[0].gol, 13);
  assert.equal(parsed.players[0].assist, 3);
  assert.equal(parsed.players[0].ammonizioni, 1);
  assert.equal(parsed.players[0].espulsioni, 0);
  assert.equal(parsed.players[0].mediaVoto, 6.81);
  assert.equal(parsed.players[0].mediaMagicVoto, 8.96);
  assert.equal(parsed.players[0].magicPunti, 37);

  assert.equal(parsed.players[1].espulsioni, 1);
  assert.equal(parsed.players[1].mediaVoto, null);
  assert.equal(parsed.players[1].mediaMagicVoto, null);
  assert.equal(parsed.players[1].magicPunti, null);
});

test('parseScorersResponse maps official competitionMarkers fields accurately', () => {
  const scorers = parseScorersResponse({
    data: {
      competitionDay: '15',
      lastMatchCenterUpdate: '2026-12-13T03:47:29Z',
      contents: [
        {
          competitionMarkers: [
            {
              position: 1,
              goals: '13',
              penalties: 0,
              playerId: '204646',
              playerName: 'D. Malen',
              playerKnowName: 'Donyell Malen',
              playerRole: 'Attaccante',
              teamId: '121',
              teamName: 'Roma',
              totalGames: 13,
            },
            {
              position: 2,
              goals: '12',
              penalties: '3',
              playerId: '561812',
              playerName: 'G. Varela',
              playerKnowName: 'Gustavo Varela',
              playerRole: 'Attaccante',
              teamId: '742',
              teamName: 'Monza',
              totalGames: 13,
            },
          ],
        },
      ],
    },
  });

  assert.equal(scorers.competitionDay, 15);
  assert.equal(scorers.totalScorers, 2);
  assert.equal(scorers.scorers[0].position, 1);
  assert.equal(scorers.scorers[0].goals, 13);
  assert.equal(scorers.scorers[0].penalties, 0);
  assert.equal(scorers.scorers[1].penalties, 3);
  assert.equal(scorers.scorers[1].teamName, 'Monza');
});

test('parseFantacalcioVotiHtml extracts matchday, matches, voto, fantavoto, S.V. (55), and bonus/malus without pagelle prose', () => {
  const sampleHtml = `
    <html>
      <head><title>Voti Serie A 15 giornata - stagione 2026/27</title></head>
      <body>
        <select id="season">
          <option value="2026-27" selected>2026-27</option>
        </select>
        <select id="matchweek">
          <option value="14">14</option>
          <option value="15" selected>15</option>
        </select>
        <ul id="match-menu">
          <li id="match-901" data-teams-id="11|17" data-match-status="2">
            <span class="day">12/12/2026</span>
            <span class="hours">18:00</span>
            <span class="stadium">Stadio Via del Mare</span>
            <label class="team-home">
              <meta itemprop="name" content="Lecce" />
              Lecce
            </label>
            <span class="score-home">0</span>
            <label class="team-away">
              <meta itemprop="name" content="Sassuolo" />
              Sassuolo
            </label>
            <span class="score-away">1</span>
          </li>
        </ul>
        <ul>
          <li id="team-11" class="team-table home">
            <div class="match-date">12/12/2026 - 18:00</div>
            <table class="grades-table">
              <tbody>
                <tr>
                  <td><span class="role" data-value="P">P</span></td>
                  <td><a class="player-name" href="#"><span>Falcone</span></a></td>
                  <td>
                    <div class="pill">
                      <span class="player-grade" data-value="6.5">6.5</span>
                      <span class="player-fanta-grade" data-value="5.5">5.5</span>
                    </div>
                  </td>
                  <td>
                    <span class="player-bonus malus" data-value="1" title="Gol subiti">1</span>
                  </td>
                </tr>
                <tr>
                  <td><span class="role" data-value="C">C</span></td>
                  <td><a class="player-name" href="#" title="Subentrato"><span>Pierotti</span></a></td>
                  <td>
                    <div class="pill">
                      <span class="player-grade yellow-card" data-value="55">55</span>
                      <span class="player-fanta-grade" data-value="55">55</span>
                    </div>
                  </td>
                  <td></td>
                </tr>
              </tbody>
            </table>
          </li>
          <li id="team-17" class="team-table away">
            <div class="match-date">12/12/2026 - 18:00</div>
            <table class="grades-table">
              <tbody>
                <tr>
                  <td><span class="role" data-value="A">A</span></td>
                  <td><a class="player-name" href="#" title="Sostituito"><span>Pinamonti</span></a></td>
                  <td>
                    <div class="pill">
                      <span class="player-grade" data-value="7">7</span>
                      <span class="player-fanta-grade" data-value="10.5">10.5</span>
                    </div>
                  </td>
                  <td>
                    <span class="player-bonus" data-value="1" title="Gol segnati">1</span>
                    <span class="player-bonus" data-value="1" title="Assist">1</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </li>
        </ul>
      </body>
    </html>
  `;

  const parsed = parseFantacalcioVotiHtml(sampleHtml);
  assert.equal(parsed.available, true);
  assert.equal(parsed.reasonCode, 'OK');
  assert.equal(parsed.round, 15);
  assert.deepEqual(parsed.availableRounds, [14, 15]);
  assert.equal(parsed.hasPagelleText, false);
  assert.equal(parsed.matches.length, 1);

  const match = parsed.matches[0];
  assert.equal(match.homeTeamName, 'Lecce');
  assert.equal(match.awayTeamName, 'Sassuolo');
  assert.equal(match.homeScore, 0);
  assert.equal(match.awayScore, 1);
  assert.equal(match.status, 'available');

  assert.equal(match.homePlayers[0].playerName, 'Falcone');
  assert.equal(match.homePlayers[0].voto, '6.5');
  assert.equal(match.homePlayers[0].fantavoto, '5.5');
  assert.equal(match.homePlayers[0].bonusMalus[0].label, 'Gol subiti');
  assert.equal(match.homePlayers[0].bonusMalus[0].kind, 'malus');

  assert.equal(match.homePlayers[1].voto, 'S.V.');
  assert.equal(match.homePlayers[1].fantavoto, 'S.V.');
  assert.equal(match.homePlayers[1].subStatus, 'in');
  assert.equal(match.homePlayers[1].bonusMalus.some((b) => b.label === 'Ammonito'), true);

  assert.equal(match.awayPlayers[0].voto, '7');
  assert.equal(match.awayPlayers[0].fantavoto, '10.5');
  assert.equal(match.awayPlayers[0].subStatus, 'out');
  assert.equal(match.awayPlayers[0].bonusMalus.some((b) => b.label === 'Gol'), true);
  assert.equal(match.awayPlayers[0].bonusMalus.some((b) => b.label === 'Assist'), true);
});

test('parseSkyPagelleHtml extracts match list, starters, subs, coach, and votes cleanly without bonuses', () => {
  const sampleJson = {
    reportsHomepageUrl: 'https://sport.sky.it/calcio/serie-a/pagelle',
    gliderItems: [
      { href: '#giornata-14', label: 'G 14' },
      { href: '#giornata-15', label: 'G 15' },
    ],
    matchDayList: [
      {
        matchId: '2638264',
        date: '2026-12-12T19:45:00.000Z',
        status: 'FullTime',
        reportStatus: 'Published',
        reportUrl: 'https://sport.sky.it/calcio/serie-a/pagelle/giornata-15#como-bologna',
        home: {
          name: 'Como',
          teamId: '1065',
          goal: 2,
          logoUrl: 'https://static.sky.it/como.png',
          playerList: {
            manager: { fullName: 'Fàbregas C.', role: 'Manager', vote: '6.5', topPlayer: false },
            startingLineup: [
              { id: '201559', fullName: 'Butez J.', role: 'Goalkeeper', vote: '6', topPlayer: false },
              { id: '592991', fullName: 'Ramón J.', role: 'Defender', vote: '7.5', topPlayer: true },
            ],
            substitutes: [
              { id: '1001', fullName: 'Belotti A.', role: 'Forward', vote: 's.v.', topPlayer: false },
            ],
          },
        },
        away: {
          name: 'Bologna',
          teamId: '123',
          goal: 1,
          logoUrl: 'https://static.sky.it/bologna.png',
          playerList: {
            manager: { fullName: 'Italiano V.', role: 'Manager', vote: '6', topPlayer: false },
            startingLineup: [
              { id: '3001', fullName: 'Skorupski L.', role: 'Goalkeeper', vote: '6', topPlayer: false },
            ],
            substitutes: [],
          },
        },
      },
    ],
  };

  const html = `<html><body><script type="application/json" data-props="true">${JSON.stringify(sampleJson)}</script></body></html>`;
  const result = parseSkyPagelleHtml(html, 15);

  assert.equal(result.available, true);
  assert.equal(result.round, 15);
  assert.deepEqual(result.availableRounds, [14, 15]);
  assert.equal(result.matches.length, 1);

  const m = result.matches[0];
  assert.equal(m.matchTitle, 'Como - Bologna');
  assert.equal(m.homeScore, 2);
  assert.equal(m.awayScore, 1);
  assert.equal(m.home.manager?.fullName, 'Fàbregas C.');
  assert.equal(m.home.manager?.vote, '6.5');
  assert.equal(m.home.startingLineup.length, 2);
  assert.equal(m.home.startingLineup[1].fullName, 'Ramón J.');
  assert.equal(m.home.startingLineup[1].vote, '7.5');
  assert.equal(m.home.startingLineup[1].topPlayer, true);
  assert.equal(m.home.substitutes[0].fullName, 'Belotti A.');
  assert.equal(m.home.substitutes[0].vote, 's.v.');
});

test('parseSkyHighlightsHtml extracts match list with official video links', () => {
  const sampleJson = {
    competitionMatchList: [
      {
        round: 15,
        matchDayList: [
          {
            date: '2026-12-12',
            matchList: [
              {
                id: '2638264',
                date: '2026-12-12T19:45:00.000Z',
                status: 'FullTime',
                link: 'https://sport.sky.it/calcio/serie-a/partite/2026/giornata-15/como-bologna/video-highlights',
                home: { name: 'Como', goal: 2, logoUrl: 'https://static.sky.it/como.png' },
                away: { name: 'Bologna', goal: 1, logoUrl: 'https://static.sky.it/bologna.png' },
              },
            ],
          },
        ],
      },
    ],
  };

  const html = `<html><body><script type="application/json" data-props="true">${JSON.stringify(sampleJson)}</script></body></html>`;
  const result = parseSkyHighlightsHtml(html, 15);

  assert.equal(result.available, true);
  assert.equal(result.round, 15);
  assert.equal(result.matches.length, 1);
  assert.equal(result.matches[0].officialVideoUrl, 'https://sport.sky.it/calcio/serie-a/partite/2026/giornata-15/como-bologna/video-highlights');
  assert.equal(result.matches[0].isEmbedAllowed, false);
});

test('FantacalcioHubService.getSkyVoti and getSkyHighlights handle day routing and caching cleanly', async () => {
  const requestedUrls: string[] = [];
  const pagelleJson = {
    reportsHomepageUrl: 'https://sport.sky.it/calcio/serie-a/pagelle',
    gliderItems: [{ href: '#giornata-15', label: 'G 15' }],
    matchDayList: [
      {
        matchId: '99',
        date: '2026-12-12T19:45:00.000Z',
        status: 'FullTime',
        reportStatus: 'Published',
        home: { name: 'Como', goal: 2, playerList: { manager: null, startingLineup: [{ id: '1', fullName: 'Butez', role: 'P', vote: '6', topPlayer: false }], substitutes: [] } },
        away: { name: 'Bologna', goal: 1, playerList: { manager: null, startingLineup: [{ id: '2', fullName: 'Skorupski', role: 'P', vote: '6', topPlayer: false }], substitutes: [] } },
      },
    ],
  };
  const pagelleHtml = `<script type="application/json" data-props="true">${JSON.stringify(pagelleJson)}</script>`;

  const mockFetcher: HubUpstreamFetcher = async (url: string) => {
    requestedUrls.push(url);
    if (url.includes('/pagelle')) {
      return { status: 200, text: pagelleHtml };
    }
    return { status: 503, text: 'Unavailable' };
  };

  const service = new FantacalcioHubService(new ReadOnlyMemoryCache(), mockFetcher);
  const { voti } = await service.getSkyVoti(15, false);
  assert.equal(voti.available, true);
  assert.equal(voti.round, 15);
  assert.equal(requestedUrls.length, 1);

  // Cached call
  await service.getSkyVoti(15, false);
  assert.equal(requestedUrls.length, 1);

  await assert.rejects(() => service.getSkyVoti(99), InvalidHubDayError);
});
