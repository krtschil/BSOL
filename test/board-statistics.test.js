const assert = require("node:assert/strict");
const test = require("node:test");
const {createContext, loadScript} = require("./test-helpers");
const fs = require("node:fs");
const {root} = require("./test-helpers");

function context() {
	const result = createContext();
	loadScript(result, "js/board-statistics.mjs");
	return result;
}

const deal = ["AKQJT98765432...", ".AKQJT98765432..", "..AKQJT98765432.", "...AKQJT98765432"];

test("statistics button does not forward the loader context as a language", () => {
	const source = fs.readFileSync(`${root}/js/bootstrap.mjs`, "utf8");
	const handler = source.match(/document\.getElementById\("showBoardStatistics"\)\.onclick = (function\(\) \{[^\n]+\});/)[1];
	let args;
	const ctx = createContext({
		getHands(context) { context.callback(context); },
		showBoardStatistics(...values) { args = values; },
	});
	require("node:vm").runInContext(`(${handler})()`, ctx);
	assert.deepEqual(args, []);
});

test("language switches refresh visible statistics without opening hidden statistics", () => {
	const elements = new Map();
	const calls = [];
	const ctx = createContext({
		document: {getElementById(id) {
			if (!elements.has(id)) elements.set(id, {style: {}});
			return elements.get(id);
		}},
		showBoardStatistics: language => calls.push(language),
	});
	loadScript(ctx, "js/localization.mjs");
	ctx.document.getElementById("boardStatistics").hidden = false;
	ctx.changeLanguage("en");
	assert.deepEqual(calls, ["en"]);
	assert.equal(elements.get("closeBoardStatistics").textContent, "Close");
	ctx.changeLanguage("de");
	assert.deepEqual(calls, ["en","de"]);
	assert.equal(elements.get("closeBoardStatistics").textContent, "Schließen");
	elements.get("boardStatistics").hidden = true;
	ctx.changeLanguage("en");
	assert.deepEqual(calls, ["en","de"]);
});

test("language switches refresh the visible pair points", () => {
	const elements = new Map();
	const calls = [];
	const ctx = createContext({
		g_travellers: {event:{board:[{board_no:"1"}]}},
		g_hands: {boards:[{board:"1"}], pair_number:"4", direction:1},
		document: {getElementById(id) {
			if (!elements.has(id)) elements.set(id, {style:{}, hidden:true});
			return elements.get(id);
		}},
		getPlayerInfo: (pair,direction) => ({pair,direction}),
		showPairHighCardPoints: (...args) => calls.push(args),
	});
	loadScript(ctx, "js/localization.mjs");
	ctx.document.getElementById("pairHcp").hidden = false;
	ctx.changeLanguage("de");
	assert.equal(calls.length, 1);
	assert.equal(calls[0][2].pair, "4");
	assert.equal(calls[0][3], "de");
	ctx.document.getElementById("pairHcp").hidden = true;
	ctx.changeLanguage("en");
	assert.equal(calls.length, 1);
});

test("language switches update visible and subsequently displayed fork credits", () => {
	const elements = new Map();
	let visible = true;
	const ctx = createContext({
		g_credits: "initial credits",
		document: {getElementById(id) {
			if (id === "forkSourcesLink" && !visible) return null;
			if (!elements.has(id)) elements.set(id, {style: {}, hidden: true});
			return elements.get(id);
		}},
	});
	loadScript(ctx, "js/localization.mjs");
	ctx.changeLanguage("en");
	assert.equal(elements.get("forkSourcesLink").textContent, "GitHub source of this fork");
	assert.match(ctx.g_credits, />GitHub source of this fork<\/a>/);
	visible = false;
	ctx.changeLanguage("de");
	assert.match(ctx.g_credits, />GitHub-Quellen dieses Forks<\/a>/);
	visible = true;
	ctx.changeLanguage("de");
	assert.equal(elements.get("forkSourcesLink").textContent, "GitHub-Quellen dieses Forks");
});

test("board statistics enumerate all shapes with normalized theoretical probabilities", () => {
	const stats = context().calculateBoardStatistics([]);
	assert.equal(stats.distributions.length, 39);
	assert.ok(Math.abs(stats.distributions.reduce((sum,row) => sum+row.theoretical,0)-100)<1e-10);
	assert.equal(stats.distributions[0].shape, "4-4-3-2");
	assert.ok(Math.abs(stats.distributions[0].theoretical-21.5512)<0.0001);
	assert.ok(Math.abs(stats.distributions.find(row => row.shape==="4-3-3-3").theoretical-10.5361)<0.0001);
	assert.ok(stats.distributions.every((row,i,rows) => i===0 || row.theoretical<=rows[i-1].theoretical));
	assert.equal(stats.hands, 0);
});

test("board statistics count four hands per board and total standard HCP by position", () => {
	const stats = context().calculateBoardStatistics(Array.from({length:11}, () => ({Deal:deal})));
	assert.equal(stats.validBoards, 11);
	assert.equal(stats.hands, 44);
	assert.equal(stats.distributions.find(row => row.shape==="13-0-0-0").count, 44);
	assert.equal(stats.distributions.find(row => row.shape==="13-0-0-0").observed, 100);
	assert.deepEqual(Array.from(stats.points), [110,110,110,110]);
	assert.equal(stats.nsPercent, 50);
	assert.equal(stats.ewPercent, 50);
	const uneven = context().calculateBoardStatistics([{Deal: [
		"KQJT98765432.2..", "A.AKQJT9876543..", deal[2], deal[3],
	]}]);
	assert.deepEqual(Array.from(uneven.points), [6,14,10,10]);
	assert.equal(uneven.nsPercent, 40);
	assert.equal(uneven.ewPercent, 60);
});

test("board statistics explicitly exclude missing, partial and duplicated cards", () => {
	const stats = context().calculateBoardStatistics([
		{Deal:deal}, {}, {Deal:["...","...","...","..."]},
		{Deal:[deal[0],deal[0],deal[2],deal[3]]},
		{Deal:["AKQJT9876543X...",...deal.slice(1)]},
	]);
	assert.equal(stats.validBoards, 1);
	assert.equal(stats.excludedBoards, 4);
	assert.equal(stats.hands, 4);
});

test("pair high-card points follow the selected seats across direction changes", () => {
	const elements = {
		pdiroptNE: {checked:true}, pdiroptNW: {checked:false}, pdiroptSE: {checked:false},
	};
	const ctx = createContext({document: {getElementById: id => elements[id] ||= {}}});
	loadScript(ctx, "js/board-statistics.mjs");
	loadScript(ctx, "js/scoring.mjs");
	loadScript(ctx, "js/ranking.mjs");
	const uneven = ["KQJT98765432.2..", "A.AKQJT9876543..", deal[2], deal[3]];
	const hands = [
		{board:"1.1", Deal:uneven}, {board:"2", Deal:uneven}, {board:"3", Deal:uneven},
		{board:"4", Deal:deal.slice(0,3)}, {board:"6", Deal:uneven}, {board:"7", Deal:uneven},
	];
	const line = (ns,ew,contract,score) => ({
		ns_pair_number:ns, ew_pair_number:ew, contract, played_by:"N", ns_score:score || "0", ew_score:"0",
	});
	const boards = [
		{board_no:"11", traveller_line:[line("1","2","1S")]},
		{board_no:"2", traveller_line:[line("2","1","1S")]},
		{board_no:"3", traveller_line:[line("1","2","Passed")]},
		{board_no:"4", traveller_line:[line("1","2","1S")]},
		{board_no:"5", traveller_line:[line("2","1","1S")]},
		{board_no:"6", traveller_line:[line("1","2","NP","A4040")]},
		{board_no:"7", traveller_line:[line("1","2","NP","Bye")]},
		{board_no:"8", traveller_line:[line("3","4","1S")]},
	];
	const info = {pair_number:"1", direction:1, singleWinner:true, player1:"Alice", player2:"Bob"};
	const result = () => JSON.parse(JSON.stringify(ctx.calculatePairHighCardPoints(boards,hands,info)));
	assert.deepEqual(result(), {player1:26, player2:30, validBoards:3, excludedBoards:2, unplayedBoards:2});
	elements.pdiroptNE.checked = false;
	elements.pdiroptNW.checked = true;
	assert.equal(result().player1, 22);
	assert.equal(result().player2, 34);
	elements.pdiroptNW.checked = false;
	elements.pdiroptSE.checked = true;
	assert.equal(result().player1, 34);
	assert.equal(result().player2, 22);

	ctx.showPairHighCardPoints(boards,hands,info,"de");
	assert.equal(elements.pairHcpTitle.textContent, "Figurenpunkte");
	assert.equal(elements.pairHcpPlayer1.textContent, "Alice");
	assert.equal(elements.pairHcpValue1.textContent, 34);
	assert.equal(elements.pairHcpTotal.textContent, 56);
	assert.equal(elements.pairHcpPercent1.textContent, "28,3 %");
	assert.equal(elements.pairHcpPercent2.textContent, "18,3 %");
	assert.equal(elements.pairHcpPercentTotal.textContent, "46,7 %");
	assert.match(elements.pairHcpNote.textContent, /3 berücksichtigte Boards; 2 ohne vollständige\/gültige Kartenverteilung; 2/);
	ctx.showPairHighCardPoints(boards,hands,info,"en");
	assert.equal(elements.pairHcpPercent1.textContent, "28.3 %");
	ctx.showPairHighCardPoints([],hands,info,"en");
	assert.equal(elements.pairHcpValue1.textContent, "–");
	assert.equal(elements.pairHcpPercent1.textContent, "–");
	assert.equal(elements.pairHcpPercentTotal.textContent, "–");
	assert.equal(elements.pairHcpTitle.textContent, "High-card points");
});

test("pair high-card points distinguish same-numbered pairs in separate fields", () => {
	const ctx = createContext({document: {getElementById: () => ({checked:false})}});
	loadScript(ctx, "js/board-statistics.mjs");
	loadScript(ctx, "js/scoring.mjs");
	loadScript(ctx, "js/ranking.mjs");
	const uneven = ["KQJT98765432.2..", "A.AKQJT9876543..", deal[2], deal[3]];
	const boards = [{board_no:"1", traveller_line:[
		{ns_pair_number:"1", ew_pair_number:"1", contract:"1S", played_by:"N"},
	]}];
	const stats = ctx.calculatePairHighCardPoints(boards,[{board:"1",Deal:uneven}],
		{pair_number:"1", direction:2, singleWinner:false});
	assert.equal(stats.player1, 14);
	assert.equal(stats.player2, 10);
});

test("board statistics enforces the greater-than-ten threshold", () => {
	const panel = {hidden:true};
	const button = {};
	let message;
	const ctx = createContext({
		language:"de",
		g_hands:{boards:Array.from({length:10}, () => ({Deal:deal}))},
		displayError(element, text) {
			assert.equal(element, button);
			message = text;
		},
		document:{
			getElementById: id => id==="boardStatistics" ? panel : button,
		},
	});

	loadScript(ctx, "js/board-statistics.mjs");
	for (const count of [0,1,10]) {
		ctx.g_hands.boards = Array.from({length:count}, () => ({Deal:deal}));
		ctx.showBoardStatistics();
		assert.equal(panel.hidden, true);
		assert.match(message, /nur bei mehr als 10 Boards/);
		ctx.showBoardStatistics("en");
		assert.match(message, /only calculated for more than 10 boards/);
	}
});

test("entering result analysis hides board statistics for every analysis view", () => {
	const panel = {hidden:false};
	const ctx = createContext({
		document: {getElementById: () => panel},
		log() {},
		getHands() {},
		setupRanking() {},
		setupScorecard() {},
		checkAllContracts() {},
		showComparison() {},
	});
	loadScript(ctx, "js/session.mjs");
	for (const mode of ["ranking","scorecard","check","traveller"]) {
		panel.hidden = false;
		ctx.g_sessionMode = mode;
		ctx.gotoSession();
		assert.equal(panel.hidden, true);
	}
});
