const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const {spawnSync} = require("node:child_process");
const test = require("node:test");
const {createContext, loadScript, root} = require("./test-helpers");

function python(code, input = "") {
	const result = spawnSync("python3", ["-B", "-c", code], {input, encoding: "utf8"});
	assert.equal(result.status, 0, result.stderr);
	return result.stdout;
}

// Parse actual XML with the standard library, then expose the DOM operations
// used by the browser importer without adding a browser dependency.
class DOMParser {
	parseFromString(xml) {
		const tree = JSON.parse(python(`
import json, sys, xml.etree.ElementTree as ET
def node(e):
    return {"name": e.tag, "attributes": e.attrib, "text": e.text, "children": [node(c) for c in e]}
try:
    tree = node(ET.fromstring(sys.stdin.read()))
except ET.ParseError:
    tree = {"name": "parsererror", "attributes": {}, "text": "Invalid XML", "children": []}
print(json.dumps(tree))
`, xml));
		function dom(data, parentNode = null) {
			const node = {
				nodeName: data.name,
				parentNode,
				attributes: {getNamedItem: (name) => ({nodeValue: data.attributes[name] || ""})},
				childNodes: [],
				getElementsByTagName(name) {
					return this.childNodes.flatMap((child) => child.nodeName === "#text" ? [] :
						[...(child.nodeName === name ? [child] : []), ...child.getElementsByTagName(name)]);
				},
			};
			if (data.text)
				node.childNodes.push({nodeName: "#text", nodeValue: data.text, textContent: data.text});
			node.childNodes.push(...data.children.map((child) => dom(child, node)));
			node.textContent = node.childNodes.map((child) => child.textContent).join("");
			return node;
		}
		return dom({name: "#document", attributes: {}, children: [tree]});
	}
}

function importXml(xml) {
	const context = createContext({DOMParser});
	loadScript(context, "js/xml.mjs");
	return JSON.parse(context.convertXML(xml)).event;
}

test("reconstructed two-winner rankings retain award totals through XML import", () => {
	const converted = JSON.parse(python(`
import importlib.util, json, sys
sys.path.insert(0, ${JSON.stringify(path.join(root, "scripts"))})
from usebio import to_xml
spec = importlib.util.spec_from_file_location("conv", ${JSON.stringify(path.join(root, "scripts/dbf-traveller-to-json.py"))})
conv = importlib.util.module_from_spec(spec)
spec.loader.exec_module(conv)
event = {
    "event_type":"PAIRS", "board_scoring_method":"MATCH_POINTS", "winner_type":2,
    "ranking_method":"MATCH_POINTS",
    "participants":{"pair":[
        {"pair_number":1,"direction":"N","place":"1","total_score":"2.75","percentage":"70","club_points":"11",
         "player":[{"player_name":"North"},{"player_name":"South"}]},
        {"pair_number":101,"direction":"E","place":"","total_score":"","percentage":"","club_points":"0",
         "player":[{"player_name":"East"},{"player_name":"West"}]},
    ]},
    "board":[{"board_no":1,"traveller_line":[{
        "ns_pair_number":"1","ew_pair_number":"101","contract":"1NT","played_by":"N",
        "tricks":7,"score":90,"ns_match_points":2,"ew_match_points":0,
    }]}],
}
conv.complete_pair_rankings(event, {"RUNDEN":2,"BPR":1,"MAXMPS":2}, [
    {"BOARD":1,"PAIREW":101,"MPS_EW":"0"},
    {"BOARD":2,"PAIREW":101,"MPS_EW":"1.25"},
])
print(json.dumps({"event":event,"xml":to_xml({"event":event})}))
`));
	const restored = importXml(converted.xml);
	assert.equal(restored.winner_type, 2);
	assert.equal(restored.ranking_method, "MATCH_POINTS");
	assert.deepEqual(restored.participants.pair, converted.event.participants.pair.map(pair => ({
		...pair, pair_number: String(pair.pair_number),
	})));
	assert.equal(restored.participants.pair[1].total_score, "1.25");
	assert.equal(restored.participants.pair[1].percentage, "32.5000");
	assert.equal(restored.participants.pair[0].club_points, "11");
	assert.equal(restored.participants.pair[1].club_points, "0");
	assert.equal(restored.board.length, 1, "awards must not become invented played boards");
});

test("individual XML preserves all four players and seat-specific matchpoints", () => {
	const event = {
		event_type:"INDIVIDUAL", board_scoring_method:"MATCH_POINTS", winner_type:1,
		ranking_method:"MATCH_POINTS",
		participants:{pair:[1,2,3,4].map(number => ({
			pair_number:number, direction:"N", place:String(number), total_score:"2",
			percentage:"50", player:[{player_name:"Player "+number}],
		}))},
		board:[{board_no:1,traveller_line:[{
			ns_pair_number:"1",ew_pair_number:"101",contract:"1NT",played_by:"N",
			tricks:7,score:90,ns_score:90,ew_score:-90,
			ns_match_points:2,ew_match_points:0,
			player_numbers:{N:1,E:2,S:3,W:4},
			player_match_points:{N:2,E:0,S:1.5,W:0.5},
		}, {
			ns_pair_number:"1",ew_pair_number:"101",contract:"NP",played_by:"",
			tricks:"",score:"A4040",ns_score:"40%",ew_score:"40%",
			ns_match_points:4,ew_match_points:4,match_points_max:10,
			player_numbers:{N:1,E:2,S:3,W:4},
			player_match_points:{N:4,E:4,S:4,W:4},
		}]}],
	};
	const xml = python(`
import json, sys
sys.path.insert(0, ${JSON.stringify(path.join(root,"scripts"))})
from usebio import to_xml
print(to_xml(json.load(sys.stdin)))
`, JSON.stringify({event}));
	assert.match(xml, /EVENT_TYPE="INDIVIDUAL"/);
	assert.ok(xml.includes("<PLAYER_NUMBER>4</PLAYER_NUMBER>"));
	const restored = importXml(xml);
	assert.equal(restored.event_type,"Individual");
	assert.deepEqual(restored.participants.pair,event.participants.pair.map(pair => ({
		...pair,pair_number:String(pair.pair_number),
	})));
	assert.deepEqual(restored.board[0].traveller_line[0].player_numbers,
		{N:"1",E:"2",S:"3",W:"4"});
	assert.deepEqual(restored.board[0].traveller_line[0].player_match_points,
		event.board[0].traveller_line[0].player_match_points);
	assert.equal(restored.board[0].traveller_line[0].ns_pair_number,"1");
	assert.equal(restored.board[0].traveller_line[0].ew_pair_number,"101");
	const award = restored.board[0].traveller_line[1];
	assert.equal(award.score,"A4040");
	assert.equal(award.contract,"NP");
	assert.equal(award.ns_score,"40%");
	assert.equal(award.ew_score,"40%");
	assert.equal(award.match_points_max,10);
	assert.deepEqual(award.player_match_points,{N:4,E:4,S:4,W:4});
});

test("XML imports LIN data exclusively from LIN_DATA, not NOTES", () => {
	for (const linElement of ["<LIN_DATA>qx|1|</LIN_DATA>", "<LIN_DATA />", ""]) {
		const xml = `<USEBIO Version="1.2">
			<EVENT EVENT_TYPE="PAIRS">
				<BOARD_SCORING_METHOD>MATCH_POINTS</BOARD_SCORING_METHOD>
				<PARTICIPANTS />
				<BOARD><BOARD_NUMBER>1</BOARD_NUMBER>
					<TRAVELLER_LINE>
						<SCORE>90</SCORE>
						${linElement}
						<NOTES>BSOL:{"lindata":"qx|2|","ns_score":"custom","round":3}</NOTES>
					</TRAVELLER_LINE>
				</BOARD>
			</EVENT>
		</USEBIO>`;
		const line = importXml(xml).board[0].traveller_line[0];
		assert.equal(line.lindata, linElement.includes("qx|1|") ? "qx|1|" : "");
		assert.equal(line.ns_score, "custom");
		assert.equal(line.round, 3);
	}
});

for (const [fixture, scoring, pointsTag] of [
	["bbo-extractor-sample.csv", "MatchPoints", "NS_MATCH_POINTS"],
	["bbo-extractor-imps-sample.csv", "IMP", "NS_CROSS_IMP_POINTS"],
]) {
	test(`BBO creates sibling USEBIO XML and imports ${scoring} without losing results`, () => {
		const directory = fs.mkdtempSync(path.join(os.tmpdir(), "bsol-usebio-"));
		try {
			const output = path.join(directory, "traveller.json");
			const converted = spawnSync("python3", ["-B", path.join(root, "scripts/bbo-csv-to-json.py"),
				"--csv", path.join(root, "test/fixtures", fixture), "--output", output], {encoding: "utf8"});
			assert.equal(converted.status, 0, converted.stderr);
			const original = JSON.parse(fs.readFileSync(output, "utf8")).event;
			const xml = fs.readFileSync(path.join(directory, "traveller.xml"), "utf8");
			assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n' +
				'<!DOCTYPE USEBIO SYSTEM "https://www.ebu.co.uk/usebio/usebio_v1_2_ext.dtd">\n' +
				'<USEBIO Version="1.2">'));
			assert.match(xml, /<USEBIO Version="1.2">/);
			assert.match(xml, new RegExp(`<${pointsTag}>`));
			assert.match(xml, /<PLAYER>\s*<PLAYER_NAME>/);
			assert.match(xml, /<LIN_DATA>/);
			assert.match(xml, /<NOTES>BSOL:\{"lindata":/);
			if (original.participants.pair.some(pair => pair.bbo_points))
				assert.match(xml, /"bbo_points":\s*"2\.2"/);
			const xmlLindata = JSON.parse(python(`
import json, sys, xml.etree.ElementTree as ET
root = ET.fromstring(sys.stdin.read())
print(json.dumps([node.text for node in root.findall(".//TRAVELLER_LINE/LIN_DATA")]))
`, xml));
			assert.deepEqual(xmlLindata, original.board.flatMap((board) =>
				board.traveller_line.map((line) => line.lindata).filter(Boolean)));
			const adjustedLines = JSON.parse(python(`
import json, re, sys, xml.etree.ElementTree as ET
root = ET.fromstring(sys.stdin.read())
print(json.dumps([
    {"contract": line.findtext("CONTRACT"), "score": line.findtext("SCORE")}
    for line in root.findall(".//TRAVELLER_LINE")
    if re.fullmatch(r"A\\d{4}", line.findtext("SCORE", ""))
]))
`, xml));
			if (scoring === "MatchPoints")
				assert.ok(adjustedLines.length > 0, "fixture must contain an artificial adjusted score");
			for (const line of adjustedLines) {
				assert.equal(line.contract, null, "omit adjusted contracts as Bridgewebs does");
				assert.equal(line.score, "A5050");
			}
			const restored = importXml(xml);
			assert.equal(restored.board_scoring_method, scoring);
			assert.deepEqual(restored.participants.pair,
				original.participants.pair.map((pair) => ({...pair, pair_number: String(pair.pair_number)})));
			assert.equal(restored.board.length, original.board.length);
			let linLines = 0;
			for (let i = 0; i < original.board.length; i++) {
				assert.equal(restored.board[i].traveller_line.length, original.board[i].traveller_line.length);
				original.board[i].traveller_line.forEach((before, j) => {
					const after = restored.board[i].traveller_line[j];
					for (const key of Object.keys(before))
						assert.equal(String(after[key]), String(key === "lindata" ? before[key] ?? "" : before[key]),
							`${i}/${j}: ${key}`);
					if (before.lindata) {
						linLines++;
						assert.equal(after.lindata, before.lindata);
					}
				});
			}
			assert.ok(linLines > 0, "fixture must contain LIN data");
		} finally {
			fs.rmSync(directory, {recursive: true});
		}
	});
}

const dbfLoader = `
import importlib.util, json, sys
sys.path.insert(0, ${JSON.stringify(path.join(root, "scripts"))})
spec = importlib.util.spec_from_file_location("conv", ${JSON.stringify(path.join(root, "scripts/dbf-traveller-to-json.py"))})
conv = importlib.util.module_from_spec(spec)
spec.loader.exec_module(conv)
`;

for (const mode of ["pairs", "teams"]) {
	test(`DBF ${mode} writes JSON and XML retaining Unicode and BSOL analysis`, () => {
		const directory = fs.mkdtempSync(path.join(os.tmpdir(), "bsol-dbf-xml-"));
		try {
			const output = path.join(directory, "results.json");
			python(dbfLoader + `
participants = [
    {"P_NUMMER": 1, "NS": True, "NAME1": "Müller & <Nord>", "NAME2": "Süd"},
    {"P_NUMMER": 1, "NS": False, "NAME1": "Ost", "NAME2": "West"},
    {"P_NUMMER": 2, "NS": True, "NAME1": "Other N", "NAME2": "Other S"},
    {"P_NUMMER": 2, "NS": False, "NAME1": "Other E", "NAME2": "Other W"},
]
if ${JSON.stringify(mode)} == "pairs":
    participants = [p for p in participants if p["NS"]]
results = [
    {"TEAM_NR": 1, "PAARNR": 1, "PLATZ": 1, "PUNKTE": 12, "PROZENT": 60, "GEGNER1": 2, "PUNKTE1": 12, "CPS": 35},
    {"TEAM_NR": 2, "PAARNR": 2, "PLATZ": 2, "PUNKTE": 8, "PROZENT": 40, "GEGNER1": 1, "PUNKTE1": 8, "CPS": 0},
]
play = [
    {"BOARD": 1, "RUNDE": 3, "HOME_NS": 2, "HOME_EW": 2, "VISIT_NS": 1, "VISIT_EW": 1,
     "CONTRACT_H": "4 P", "CONTRACT_V": "3 P", "RESVAL_H": 420, "RESVAL_V": 170,
     "RESULT_H": "=", "RESULT_V": "=", "NS_EW_H": "N", "NS_EW_V": "S",
     "PAIRNS": 1, "PAIREW": 2, "CONTRACT": "4 P", "RESULT": "=", "NS_EW": "N",
     "RESVAL_NS": 420, "RESVAL_EW": -420, "MPS_NS": 6, "MPS_EW": 4},
    {"BOARD": 0, "RUNDE": 3, "HOME_NS": 2, "VISIT_EW": 1, "IMPS_H": 6, "IMPS_V": 0},
]
conv.read_dbf = lambda p: {"participants": participants, "results": results, "play": play}[p.name]
sys.argv = ["converter", "--mode", ${JSON.stringify(mode)}, "--play-dbf", "play",
    "--participants-dbf", "participants", "--results-dbf", "results", "--output", ${JSON.stringify(output)}]
conv.main()
`);
			const original = JSON.parse(fs.readFileSync(output, "utf8")).event;
			const xml = fs.readFileSync(path.join(directory, "results.xml"), "utf8");
			assert.match(xml, /&amp; &lt;Nord&gt;/);
			const restored = importXml(xml);
			assert.equal(restored.event_type, mode === "teams" ? "Teams" : "Pairs");
			assert.deepEqual(restored.participants.pair.map((pair) => pair.player),
				original.participants.pair.map((pair) => pair.player));
			for (let i = 0; i < original.board[0].traveller_line.length; i++) {
				for (const [key, value] of Object.entries(original.board[0].traveller_line[i]))
					assert.equal(String(restored.board[0].traveller_line[i][key]),
						String(key === "lindata" ? value ?? "" : value), key);
			}
			if (mode === "teams") {
				assert.match(xml, /<TEAM TEAM_ID="1">/);
				assert.match(xml, /<MATCH_SCORING_METHOD>VPS</);
				assert.match(xml, /<TEAM_SCORE>8</);
				assert.match(xml, /<OPPOSING_TEAM_SCORE>12</);
				assert.match(xml, /<IMPS>6</);
				assert.deepEqual(restored.cross_table, original.cross_table);
				assert.deepEqual(restored.team_matches, original.team_matches);
				assert.deepEqual(restored.butler, original.butler);
				assert.equal(restored.board[0].butler_datum, original.board[0].butler_datum);
				assert.equal(restored.ranking_method, original.ranking_method);
			}
		} finally {
			fs.rmSync(directory, {recursive: true});
		}
	});
}

test("legacy XML import and malformed XML handling", () => {
	const event = importXml(fs.readFileSync(path.join(root, "test/fixtures/sample-traveller.xml"), "utf8"));
	assert.equal(event.event_type, "Pairs");
	assert.equal(event.board[0].traveller_line[0].contract, "4S");
	assert.throws(() => importXml("<USEBIO>"), /Invalid USEBIO XML/);
	assert.throws(() => importXml("<USEBIO/>"), /contains no EVENT/);
	assert.throws(() => importXml('<EVENT><NOTES>BSOL:{broken}</NOTES></EVENT>'), /JSON/);
});

test("BBO tournament date is retained in JSON, USEBIO XML and XML import", () => {
	const directory = fs.mkdtempSync(path.join(os.tmpdir(), "bsol-bbo-date-"));
	try {
		const input = path.join(directory, "input.csv");
		const output = path.join(directory, "output.json");
		const fixture = fs.readFileSync(path.join(root, "test/fixtures/bbo-extractor-sample.csv"), "utf8");
		for (const date of ["2026-10-14", "2024-02-29", "", "2026-02-30"]) {
			fs.writeFileSync(input, `#Date,${date},Date:${date}\n${fixture}`);
			const result = spawnSync("python3", ["-B", path.join(root, "scripts/bbo-csv-to-json.py"),
				"--csv", input, "--output", output], {encoding: "utf8"});
			if (date === "2026-02-30") {
				assert.notEqual(result.status, 0);
				assert.match(result.stderr, /ValueError/);
				continue;
			}
			assert.equal(result.status, 0, result.stderr);
			const event = JSON.parse(fs.readFileSync(output, "utf8")).event;
			const xml = fs.readFileSync(path.join(directory, "output.xml"), "utf8");
			assert.equal(event.date, date || undefined);
			assert.equal(importXml(xml).date, date || undefined);
			if (date)
				assert.ok(xml.includes(`<DATE>${date.split("-").reverse().join("/")}</DATE>`));
			else
				assert.doesNotMatch(xml, /<DATE>/);
		}
	} finally {
		fs.rmSync(directory, {recursive: true});
	}
});
