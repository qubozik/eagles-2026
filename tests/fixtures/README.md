# ESPN API fixtures

Trimmed response shapes used by the transform unit tests. They follow the fields the app consumes from ESPN's public (unofficial) NFL endpoints for team **21** (Philadelphia Eagles) and season **2026**.

| Fixture | Endpoint family |
| --- | --- |
| `schedule.json` | `site.api.espn.com/.../teams/21/schedule?season=2026` |
| `standings.json` | `site.web.api.espn.com/apis/v2/sports/football/nfl/standings?season=2026&seasontype=2` |
| `roster.json` | `site.api.espn.com/.../teams/21/roster` |
| `injuries.json` | `site.api.espn.com/.../injuries?team=21` (includes a second team so tests cover filtering) |
| `news.json` | `site.api.espn.com/.../news?team=21` |
| `teamStats.json` | `sports.core.api.espn.com/.../seasons/2026/types/2/teams/21/statistics` |
| `leaders.json` | `sports.core.api.espn.com/.../seasons/2026/types/2/teams/21/leaders` |

To refresh a fixture, fetch the endpoint and keep only the fields shown in the existing file. The normalizers also tolerate the alternate shapes noted in their comments.
