export const STARFALL_GUILD_ID = '1570887770228916264';
export const STARFALL_MOD_ROLE_ID = '1577325386516398200';
export const STARFALL_KAI_ROLE_ID = '1578502824508137505';
export const STARFALL_MORZAR_ROLE_ID = '1578503794159915124';
export const STARFALL_COVER_DELAY_MS = 10 * 60_000;
export const STARFALL_COVER_PREFIX = "I'm covering for Mor’zar. ";

const allMessages = new Set([
  '1577374105785860116', '1577331554353549434', '1577331110596051055',
  '1577373454875758673', '1577331359863808090',
]);
const nameOrTag = new Set([
  '1570887773664186390', '1577375116189376683', '1577375392489279539',
  '1577335827304812586', '1572100823322988654', '1572101088222646292',
  '1577379900124430386', '1577380721440329808', '1577380336919257338',
  '1574898257560346654',
]);

const torontoHour = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Toronto',
  hour: 'numeric',
  hourCycle: 'h23',
});

export type StarfallTier = 1 | 2 | 3;

interface StarfallChannel {
  id: string;
  name: string;
  type: number;
  parent_id?: string;
}

export function selectStarfallChannels(channels: StarfallChannel[], threads: StarfallChannel[]) {
  const parents = new Set(channels.filter(channel => [0, 2, 5, 13, 15, 16].includes(channel.type)).map(channel => channel.id));
  const messageChannels = channels.filter(channel => [0, 2, 5, 13].includes(channel.type));
  const messageThreads = threads.filter(thread =>
    [10, 11, 12].includes(thread.type) && parents.has(thread.parent_id || '')
  );
  return [...messageChannels, ...messageThreads].filter(channel => /^\d+$/.test(channel.id));
}

export function starfallTier(channelId: string, parentId?: string): StarfallTier {
  if (allMessages.has(channelId)) return 1;
  if (nameOrTag.has(channelId)) return 2;
  if (parentId && allMessages.has(parentId)) return 1;
  if (parentId && nameOrTag.has(parentId)) return 2;
  return 3;
}

export function starfallDisposition(input: {
  tier: StarfallTier;
  timestamp: number;
  hardKaiTag: boolean;
  hardMorzarTag: boolean;
  modRoleTag: boolean;
  kaiName: boolean;
  automated: boolean;
}): 'personal-tag' | 'moderator-on-shift' | 'moderator-backup' | 'name-mention' | 'log' | 'ignore' {
  const passive = input.tier === 1 ? 'log' : 'ignore';
  if (input.automated) return passive;
  if (input.hardKaiTag) return 'personal-tag';
  if (input.hardMorzarTag) return passive;
  if (input.modRoleTag) {
    const hour = Number(torontoHour.format(input.timestamp));
    return hour >= 8 && hour < 20 ? 'moderator-on-shift' : 'moderator-backup';
  }
  return input.tier !== 3 && input.kaiName ? 'name-mention' : passive;
}

export function starfallReplyFrom(
  message: { author?: { id?: string; bot?: boolean }; webhook_id?: string; message_reference?: { message_id?: string } },
  sourceId: string,
  botIds: string[],
): boolean {
  return message.author?.bot === true
    && !message.webhook_id
    && botIds.includes(message.author.id || '')
    && message.message_reference?.message_id === sourceId;
}

export function discordSnowflakeAt(ms: number): string {
  return ((BigInt(ms) - 1420070400000n) << 22n).toString();
}
