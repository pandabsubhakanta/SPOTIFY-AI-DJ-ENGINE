# Database Schema (MongoDB / Mongoose)

The persistence layer uses six Mongoose collections matching PRD Section 7.2.1.

## 1. `users` (`backend/src/models/User.js`)
| Field | Type | Notes |
| :--- | :--- | :--- |
| `_id` | `String` | e.g., `u_501`, `u_admin` |
| `email` | `String` | Unique, lowercase, trimmed |
| `displayName` | `String` | Max 60 chars |
| `passwordHash` | `String` | bcrypt hash |
| `role` | `String` | Enum: `listener`, `co_dj`, `host`, `admin` |
| `preferences.genreAffinity` | `[String]` | Seeded/user genre tags |
| `refreshTokenHash` | `String` | Hashed active refresh token (nullable) |
| `createdAt`, `updatedAt` | `Date` | Mongoose timestamps |

## 2. `tracks_with_acoustic_features` (`backend/src/models/Track.js`)
Indexed on `{ "acoustic.bpm": 1, "acoustic.camelotKey": 1 }`.

| Field | Type | Notes |
| :--- | :--- | :--- |
| `_id` | `String` | e.g., `t_2001` |
| `title`, `artist`, `genre` | `String` | Track metadata |
| `durationSeconds` | `Number` | `10..3600` |
| `audioAssetUrl` | `String` | Local `/audio/*.wav` path |
| `acoustic.bpm` | `Number` | `20..300` |
| `acoustic.camelotKey` | `String` | 24 valid Camelot keys (`1A`–`12A`, `1B`–`12B`) |
| `acoustic.energy` | `Number` | `0.0..1.0` |
| `acoustic.valence` | `Number` | `0.0..1.0` |
| `timeline` | `[Subdoc]` | `{ eventId, ts, type: 'sample_credit'|'trivia'|'glossary', text }` |

## 3. `dj_lounges` (`backend/src/models/DjLounge.js`)
Indexed on `{ hostUserId: 1, status: 1 }`.

| Field | Type | Notes |
| :--- | :--- | :--- |
| `_id` | `String` | e.g., `lg_77120` |
| `title` | `String` | Lounge title |
| `inviteCode` | `String` | Unique uppercase code (`SP-XXXX`) |
| `hostUserId` | `String` | Current Host `userId` |
| `coDjUserIds` | `[String]` | Promoted Co-DJ IDs |
| `vibeProfile` | `String` | e.g., `High-Energy EDM` |
| `currentTrackId` | `String` | Active Now Playing track |
| `playbackState` | `Object` | `{ currentTs, isPlaying, updatedAt }` |
| `queue` | `[Subdoc]` | `{ trackId, position (1000-step sparse int), voteCount, voters, addedByUserId, addedAt }` |
| `soundclash` | `Object` | `{ active, battleId, slotTarget, candidates, openedAt, closesAt, winningTrackId }` |
| `status` | `String` | `scheduled`, `live`, `ended` |
| `hostDisconnected`, `locked` | `Boolean` | Moderation & disconnect flags |
| `mutedUserIds`, `removedUserIds`, `participantIds` | `[String]` | Moderation & participation tracking |
| `peakConcurrentParticipants` | `Number` | Analytics metric |
| `settings` | `Object` | `{ maxParticipants, aiVerbosity, bpmTolerancePct, soundclashEnabled }` |
| `lastSentimentScore` | `Number` | Latest rolling sentiment (`0.0..1.0`) |
| `summarySnapshot` | `Mixed` | Persisted on session end |

## 4. `queue_events` (`backend/src/models/QueueEvent.js`)
Append-only event log indexed on `{ loungeId: 1, ts: 1 }`.
- `type`: `vote`, `reorder`, `segue`, `battleOpened`, `battleResolved`, `chat`, `sentimentTick`, `aiQuestion`, `moderation`, `presence`
- `payload`: `Mixed`, `ts`: `Number` (epoch ms)

## 5. `chat_messages` (`backend/src/models/ChatMessage.js`)
Indexed on `{ loungeId: 1, createdAt: 1 }`.
- `messageId` (unique), `loungeId`, `userId` (nullable for AI DJ), `displayName`, `msgType` (`chat`, `ai_answer`, `system`, `dj_announcement`), `body`, `sentimentScore`, `sentimentBucket`, `reactions`, `sourceEvents`, `tsSeconds`

## 6. `interactions` (`backend/src/models/Interaction.js`)
Indexed on `{ userId: 1, trackId: 1 }`.
- `userId`, `trackId`, `loungeId`, `playedSeconds`, `completed`, `liked`, `coListenedWith: [String]`
