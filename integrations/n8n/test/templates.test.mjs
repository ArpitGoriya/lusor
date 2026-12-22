import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const pkgRoot = path.resolve(__dirname, '..');

const EXPECTED_TEMPLATES = [
	'01-tiktok-instagram-research-to-sheets.json',
	'02-mobile-app-price-monitor-to-slack.json',
	'03-firecrawl-lusor-mobile-enrichment.json',
	'04-ai-agent-with-lusor-phone-tools.json',
	'05-multi-screen-app-crawl-to-webhook.json',
];

const INTERNAL_ISSUE_RE = /\b(?:STL|INT|KNOW)-\d+\b/i;
const UUID_RE =
	/\b(?!550e8400-e29b-41d4-a716-446655440000\b)[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/i;
const DASH_RE = /[\u2013\u2014]/;

test('All 5 workflow templates are valid importable n8n JSON with sticky notes and clean hygiene', () => {
	const templatesDir = path.join(pkgRoot, 'templates');

	for (const fileName of EXPECTED_TEMPLATES) {
		const fullPath = path.join(templatesDir, fileName);
		assert.ok(fs.existsSync(fullPath), `Missing template ${fileName}`);

		const raw = fs.readFileSync(fullPath, 'utf8');
		assert.doesNotMatch(raw, INTERNAL_ISSUE_RE, `${fileName} must not contain internal issue IDs`);
		assert.doesNotMatch(raw, UUID_RE, `${fileName} must not contain raw UUIDs`);
		assert.doesNotMatch(raw, DASH_RE, `${fileName} must not contain em/en dashes`);
		assert.doesNotMatch(raw, /sk-[A-Za-z0-9]{20,}/, `${fileName} must not contain real secrets`);

		const workflow = JSON.parse(raw);
		assert.equal(typeof workflow.name, 'string');
		assert.ok(workflow.name.length > 0);
		assert.equal(workflow.active, false);
		assert.ok(Array.isArray(workflow.nodes) && workflow.nodes.length >= 3);

		const names = new Set();
		const ids = new Set();
		let hasStickyNote = false;
		let hasLusorNode = false;
		let hasLusorToolNode = false;

		for (const node of workflow.nodes) {
			assert.ok(node.id && !ids.has(node.id), `${fileName}: duplicate or empty node id ${node.id}`);
			ids.add(node.id);
			assert.ok(
				node.name && !names.has(node.name),
				`${fileName}: duplicate or empty node name ${node.name}`,
			);
			names.add(node.name);
			assert.equal(Array.isArray(node.position) && node.position.length, 2);

			if (node.type === 'n8n-nodes-base.stickyNote') {
				hasStickyNote = true;
				assert.equal(typeof node.parameters.content, 'string');
				assert.ok(String(node.parameters.content).length > 30);
			}
			if (node.type === 'n8n-nodes-lusor.lusor') {
				hasLusorNode = true;
			}
			if (node.type === 'n8n-nodes-lusor.lusorTool') {
				hasLusorToolNode = true;
			}
		}

		assert.ok(hasStickyNote, `${fileName} must include a stickyNote setup guide`);
		assert.ok(
			hasLusorNode || hasLusorToolNode,
			`${fileName} must include an n8n-nodes-lusor.lusor or n8n-nodes-lusor.lusorTool node`,
		);
		if (fileName === '04-ai-agent-with-lusor-phone-tools.json') {
			assert.ok(hasLusorToolNode, `${fileName} must wire n8n-nodes-lusor.lusorTool for AI Agent`);
		}

		for (const [sourceName, outputs] of Object.entries(workflow.connections)) {
			assert.ok(names.has(sourceName), `${fileName}: connection source "${sourceName}" not in nodes`);
			for (const branches of Object.values(outputs)) {
				for (const targets of branches) {
					for (const target of targets) {
						assert.ok(
							names.has(target.node),
							`${fileName}: connection target "${target.node}" not in nodes`,
						);
					}
				}
			}
		}
	}
});

test('README has no em/en dashes, no internal IDs, and never writes USB only', () => {
	const readme = fs.readFileSync(path.join(pkgRoot, 'README.md'), 'utf8');
	assert.doesNotMatch(readme, DASH_RE, 'README must not contain em/en dashes');
	assert.doesNotMatch(readme, INTERNAL_ISSUE_RE, 'README must not contain internal issue IDs');
	assert.doesNotMatch(readme, /usb only/i, 'README must never write USB only');
});
