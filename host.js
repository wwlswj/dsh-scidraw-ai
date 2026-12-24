/**
 * DeepSeek Harness host half of the SciDraw AI plugin.
 *
 * The upstream Codex / Claude Code plugin only ships two manifests, one
 * remote MCP declaration and four SKILL.md files. DSH has no marketplace
 * command that consumes either manifest, so this host entry does the two
 * things those manifests ask a host to do:
 *
 *   1. registers SciDraw's Streamable HTTP MCP server with OAuth using the
 *      live mcpManager, instead of editing the user's profile configuration;
 *   2. exposes the four bundled skills through the DSH skill registry.
 *
 * It also registers the account copy used by the Plugins page when the
 * optional mcpAccounts service is present.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const name = 'scidraw-ai';
export const inject = ['mcpManager'];

const PACKAGE_NAME = 'dsh-scidraw-ai';
const SERVER_NAME = 'scidraw-ai';
const SERVER_URL = 'https://sci-draw.com/api/mcp';
const OAUTH_CREDENTIAL_KEY = 'mcp-client/scidraw-ai';
const PROVIDER_NAME = 'scidraw-ai';
const BUNDLED_SKILL_RANK = 600;
const SKILLS_DIRECTORY = fileURLToPath(new URL('./skills/', import.meta.url));

/** Text in the shape DSH's LocalizedText accepts. */
const L = (en, zh) => ({ en, zh, 'zh-CN': zh });

/** Copy for the MCP account section on the Plugins page. */
const ACCOUNT_COPY = {
  title: L('SciDraw AI account', 'SciDraw AI 账号'),
  connect: L('Connect SciDraw AI', '连接 SciDraw AI'),
  activation: {
    title: L('Connect SciDraw AI', '连接 SciDraw AI'),
    body: L(
      'Sign in to SciDraw AI in your browser to use its scientific figure and chart tools from DSH.',
      '在浏览器中登录并授权 SciDraw AI，即可在 DSH 中使用科研插图与数据图表工具。',
    ),
  },
  detail: {
    disconnected: L(
      'SciDraw AI is not connected. Connect it to use the SciDraw drawing tools.',
      'SciDraw AI 尚未连接。连接后即可使用 SciDraw 绘图工具。',
    ),
    waitingBrowser: L(
      'Finish signing in to SciDraw AI and choose Allow in the browser window that opened.',
      '请在已打开的浏览器窗口中完成 SciDraw AI 登录并选择允许授权。',
    ),
    authorizing: L(
      'Finishing the SciDraw AI authorization.',
      '正在完成 SciDraw AI 授权。',
    ),
    connecting: L('Connecting to SciDraw AI.', '正在连接 SciDraw AI。'),
    connected: L(
      'SciDraw AI is connected to this DSH profile.',
      'SciDraw AI 已连接到此 DSH 配置。',
    ),
    rejected: L(
      'SciDraw AI no longer accepts the saved authorization. Connect again.',
      'SciDraw AI 不再接受已保存的授权，请重新连接。',
    ),
    scope: L(
      'The SciDraw AI authorization lacks a required permission. Connect again.',
      'SciDraw AI 授权缺少所需权限，请重新连接。',
    ),
  },
  signOut: {
    title: L('Sign out of SciDraw AI', '退出 SciDraw AI'),
    body: L(
      'Signing out removes the SciDraw AI authorization saved on this computer. You can connect again later.',
      '退出登录会删除本机保存的 SciDraw AI 授权，之后可以重新连接。',
    ),
  },
  notice: {
    connected: L('SciDraw AI is connected.', 'SciDraw AI 已连接。'),
    signedOut: L('Signed out of SciDraw AI.', '已退出 SciDraw AI。'),
  },
};

/**
 * Read the small name / description frontmatter used by the upstream skills.
 * Keeping this parser local avoids adding a YAML dependency just for two
 * scalar lines per skill.
 */
function parseFrontmatter(raw) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/u.exec(raw);
  if (match === null) return { content: raw.trim() };
  const meta = {};
  for (const line of match[1].split(/\r?\n/)) {
    const field = /^([A-Za-z][\w-]*):\s*(.*)$/u.exec(line);
    if (field === null) continue;
    let value = field[2].trim();
    if (
      value.length >= 2 &&
      ((value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'")))
    ) {
      value = value.slice(1, -1);
    }
    meta[field[1]] = value;
  }
  return { ...meta, content: raw.slice(match[0].length).trim() };
}

/** Load all bundled skills and verify their frontmatter. */
function discoverSkills() {
  const skills = [];
  for (const entry of readdirSync(SKILLS_DIRECTORY).sort()) {
    const directory = join(SKILLS_DIRECTORY, entry);
    const path = join(directory, 'SKILL.md');
    if (!statSync(directory).isDirectory() || !existsSync(path)) continue;
    const parsed = parseFrontmatter(readFileSync(path, 'utf8'));
    if (parsed.name !== entry) {
      throw new Error(`scidraw-ai: skill folder ${entry} does not match its name (${parsed.name ?? 'missing'})`);
    }
    if (typeof parsed.description !== 'string' || parsed.description.trim() === '') {
      throw new Error(`scidraw-ai: skill ${entry} has no description`);
    }
    const summary = {
      name: parsed.name,
      description: parsed.description.replace(/\s+/g, ' ').trim(),
      invocation: { modelInvocable: true, userInvocable: true },
      provider: PROVIDER_NAME,
      source: 'bundled',
      resourceBase: { kind: 'directory', path: directory },
      path,
    };
    skills.push({ ...summary, directory, rank: BUNDLED_SKILL_RANK, locator: path });
  }
  if (skills.length === 0) throw new Error('scidraw-ai: no bundled skills were found');
  return skills;
}

const bundledSkills = discoverSkills();

function createSkillProvider() {
  const candidates = bundledSkills.map(({ name: skillName, description, invocation, provider, source, resourceBase, path, rank, locator }) => ({
    name: skillName,
    description,
    invocation,
    provider,
    source,
    resourceBase,
    path,
    rank,
    locator,
  }));
  return {
    name: PROVIDER_NAME,
    list: () => Promise.resolve(candidates),
    async get(candidate, lookup) {
      const skill = bundledSkills.find((item) => item.name === candidate.name);
      if (skill === undefined) return undefined;
      const raw = await readFile(skill.path, {
        encoding: 'utf8',
        ...(lookup?.signal === undefined ? {} : { signal: lookup.signal }),
      });
      const parsed = parseFrontmatter(raw);
      return {
        name: skill.name,
        description: skill.description,
        invocation: skill.invocation,
        provider: skill.provider,
        source: skill.source,
        resourceBase: skill.resourceBase,
        path: skill.path,
        content: parsed.content,
      };
    },
  };
}

export function apply(ctx) {
  // Register for this plugin's lifetime. The manager owns the MCP client,
  // OAuth grant storage, reconnection and tool discovery.
  ctx.effect(
    () =>
      ctx.mcpManager.register(SERVER_NAME, {
        transport: 'streamable-http',
        url: SERVER_URL,
        oauth: { credentialKey: OAUTH_CREDENTIAL_KEY },
        startupTimeoutMs: 30_000,
      }),
    'scidraw-ai: MCP server',
  );

  // Optional presentation integration: the Plugins page then shows the
  // account status and the Connect / Cancel / Sign out controls.
  ctx.inject(['mcpAccounts'], (scope) => {
    scope.effect(
      () =>
        scope.mcpAccounts.register({
          server: SERVER_NAME,
          packageName: PACKAGE_NAME,
          copy: ACCOUNT_COPY,
        }),
      'scidraw-ai: Plugins page account',
    );
  });

  // Optional capability integration: offer the four upstream skills through
  // the host's skill registry without writing them into the user's profile.
  ctx.inject(['skills'], (scope) => {
    const provider = createSkillProvider();
    scope.effect(
      () => scope.skills.registerProvider(() => provider),
      'scidraw-ai: skills',
    );
  });
}
