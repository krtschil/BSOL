const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const test = require("node:test");

const root = path.resolve(__dirname, "..");

test("BBO conversion repairs re-encoded UTF-8 without decoding LIN separators", () => {
	const directory = fs.mkdtempSync(path.join(os.tmpdir(), "bsol-bbo-encoding-"));
	try {
		const input = path.join(directory, "input.csv");
		const output = path.join(directory, "output.json");
		const lin = "qx||an|K%C3%83%C2%BC|an|Gr%C3%BC%C3%9Fe|an|%C3%A2%E2%82%AC%E2%80%9C|an|100%25%20%7C%20fit|";
		const fixture = fs.readFileSync(path.join(root, "test/fixtures/bbo-extractor-sample.csv"), "utf8");
		fs.writeFileSync(input, fixture.replace("qx||ah|Board%201|", lin));
		const result = spawnSync("python3", [
			path.join(root, "scripts/bbo-csv-to-json.py"),
			"--csv", input, "--output", output,
		], {encoding: "utf8"});
		assert.equal(result.status, 0, result.stderr);
		const converted = JSON.parse(fs.readFileSync(output, "utf8"));
		const actual = converted.event.board[0].traveller_line[0].lindata;
		assert.equal(actual, "qx||an|K%C3%BC|an|Gr%C3%BC%C3%9Fe|an|%E2%80%93|an|100%25%20%7C%20fit|");
		assert.equal(decodeURIComponent(actual), "qx||an|Kü|an|Grüße|an|–|an|100% | fit|");
	} finally {
		fs.rmSync(directory, {recursive: true});
	}
});

test("BBO Extractor CSV converts to BSOL Traveller JSON", () => {
	const output = path.join(os.tmpdir(), `bsol-bbo-${process.pid}.json`);
	const result = spawnSync(
		"python3",
		[
			path.join(root, "scripts", "bbo-csv-to-json.py"),
			"--csv",
			path.join(root, "test", "fixtures", "bbo-extractor-sample.csv"),
			"--output",
			output,
		],
		{ encoding: "utf8" },
	);

	assert.equal(result.status, 0, result.stderr);
	const converted = JSON.parse(fs.readFileSync(output, "utf8"));
	fs.unlinkSync(output);
	fs.unlinkSync(output.replace(/\.json$/, ".xml"));

	const event = converted.event;
	assert.equal(event.event_type, "PAIRS");
	assert.equal(event.board_scoring_method, "MATCH_POINTS");
	assert.equal(event.participants.pair.length, 2);
	assert.deepEqual(event.participants.pair[0].player, [
		{ player_name: "North One" },
		{ player_name: "South One" },
	]);
	assert.equal(event.participants.pair[0].bbo_points, "2.2");
	assert.equal(event.participants.pair[1].bbo_points, "1.7");

	assert.equal(event.board.length, 3);
	const played = event.board[0].traveller_line[0];
	assert.equal(played.contract, "4S");
	assert.equal(played.played_by, "N");
	assert.equal(played.lead, "TC");
	assert.equal(played.tricks, 10);
	assert.equal(played.score, 420);
	assert.equal(played.ns_match_points, 6);
	assert.equal(played.ew_match_points, 4);
	assert.equal(played.ew_score, -420);
	assert.equal(played.lindata, "qx||ah|Board%201|");

	const passed = event.board[1].traveller_line[0];
	assert.equal(passed.contract, "Passed");
	assert.equal(passed.played_by, "");
	assert.equal(passed.lead, "");
	assert.equal(passed.tricks, "");

	const adjusted = event.board[2].traveller_line[0];
	assert.equal(adjusted.contract, "NP");
	assert.equal(adjusted.score, "A5050");
	assert.equal(adjusted.ns_score, "50%");
	assert.equal(adjusted.ew_score, "50%");
	assert.equal(adjusted.played_by, "");
});

test("BBO Extractor CSV with Cross-IMPs columns converts to BSOL Traveller JSON", () => {
	const output = path.join(os.tmpdir(), `bsol-bbo-imps-${process.pid}.json`);
	const result = spawnSync(
		"python3",
		[
			path.join(root, "scripts", "bbo-csv-to-json.py"),
			"--csv",
			path.join(root, "test", "fixtures", "bbo-extractor-imps-sample.csv"),
			"--output",
			output,
		],
		{ encoding: "utf8" },
	);

	assert.equal(result.status, 0, result.stderr);
	const converted = JSON.parse(fs.readFileSync(output, "utf8"));
	fs.unlinkSync(output);
	fs.unlinkSync(output.replace(/\.json$/, ".xml"));

	const event = converted.event;
	assert.equal(event.event_type, "PAIRS");
	assert.equal(event.board_scoring_method, "CROSS_IMPS");
	assert.equal(event.board.length, 2);

	const played = event.board[0].traveller_line[0];
	assert.equal(played.contract, "4S");
	assert.equal(played.score, 420);
	assert.equal(played.ns_match_points, 6.5);
	assert.equal(played.ew_match_points, -6.5);

	const passed = event.board[1].traveller_line[0];
	assert.equal(passed.contract, "Passed");
	assert.equal(passed.ns_match_points, 0);
	assert.equal(passed.ew_match_points, 0);
});
