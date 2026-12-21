import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(fs.readFileSync(path.join(root, 'profile/config.json'), 'utf8'));
const token = process.env.GITHUB_TOKEN;
if (!token) {
  console.log('GITHUB_TOKEN não definido: nada foi buscado. Os cartões vão usar dados de exemplo ("Sample data").');
  process.exit(0);
}

async function gql(query, variables) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'profile-cards' },
    body: JSON.stringify({ query, variables }),
  });
  const json = await res.json();
  if (!res.ok || json.errors) throw new Error(`GitHub GraphQL: ${res.status} ${JSON.stringify(json.errors || json)}`);
  return json.data;
}

const REPO_FIELDS = `totalCount pageInfo{hasNextPage endCursor} nodes{stargazerCount languages(first:10,orderBy:{field:SIZE,direction:DESC}){edges{size node{name}}}}`;
const login = cfg.username;

const main = await gql(`query($login:String!){user(login:$login){
  login name createdAt followers{totalCount} pullRequests{totalCount} issues{totalCount}
  contributionsCollection{contributionCalendar{totalContributions weeks{contributionDays{date contributionCount weekday}}}}
  repositories(ownerAffiliations:OWNER,isFork:false,first:100,orderBy:{field:PUSHED_AT,direction:DESC}){${REPO_FIELDS}}
}}`, { login });
const user = main.user;
if (!user) throw new Error(`Usuário "${login}" não encontrado.`);

// all owned repos (paginated)
let repos = user.repositories, nodes = [...repos.nodes];
while (repos.pageInfo.hasNextPage) {
  const more = await gql(`query($login:String!,$after:String){user(login:$login){repositories(ownerAffiliations:OWNER,isFork:false,first:100,after:$after,orderBy:{field:PUSHED_AT,direction:DESC}){${REPO_FIELDS}}}}`, { login, after: repos.pageInfo.endCursor });
  repos = more.user.repositories;
  nodes.push(...repos.nodes);
}

// lifetime commits = sum of one query per year since the account was created
const now = new Date();
const years = [];
for (let y = new Date(user.createdAt).getUTCFullYear(); y <= now.getUTCFullYear(); y++) years.push(y);
const yq = years.map((y) => {
  const to = y === now.getUTCFullYear() ? now.toISOString() : `${y}-12-31T23:59:59Z`;
  return `y${y}:contributionsCollection(from:"${y}-01-01T00:00:00Z",to:"${to}"){totalCommitContributions}`;
}).join(' ');
const yd = await gql(`query($login:String!){user(login:$login){${yq}}}`, { login });
const commits = years.reduce((a, y) => a + yd.user[`y${y}`].totalCommitContributions, 0);

const langs = new Map();
for (const n of nodes) for (const e of n.languages.edges) langs.set(e.node.name, (langs.get(e.node.name) || 0) + e.size);

const cal = user.contributionsCollection.contributionCalendar;
const out = {
  generatedAt: now.toISOString(),
  login: user.login,
  followers: user.followers.totalCount,
  totals: { commits, prs: user.pullRequests.totalCount, issues: user.issues.totalCount, stars: nodes.reduce((a, n) => a + n.stargazerCount, 0), repos: user.repositories.totalCount },
  calendar: { total: cal.totalContributions, weeks: cal.weeks.map((w) => ({ days: w.contributionDays.map((d) => ({ date: d.date, count: d.contributionCount, weekday: d.weekday })) })) },
  languages: [...langs].map(([name, size]) => ({ name, size })).sort((a, b) => b.size - a.size),
};
fs.mkdirSync(path.join(root, 'profile/data'), { recursive: true });
fs.writeFileSync(path.join(root, 'profile/data/github.json'), JSON.stringify(out, null, 2));
console.log(`Dados de @${login} salvos em profile/data/github.json (${out.totals.commits} commits, ${out.totals.repos} repos).`);
