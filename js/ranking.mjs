import { getRowFromTraveller, setDefaultContracts, sortTravellerLines, showComparison, showPlayAnalysis, setButtonColor } from './traveller.mjs';
import { log } from './network.mjs';
import { getTindexByName, getTravIndex, getBoardIndex, setCurrentTraveller } from './board-utils.mjs';
import { getMakeableTricksForContract, getMakeableTricksForLead } from './makeable.mjs';
import { setBars, addSummarySection, mergeScorecardRows, setLeadForScorecardRow } from './scorecard.mjs';
import { getCachedAcc } from './accuracy.mjs';
import './import.mjs';
import { comparePairNumbers, played, getContractType, validContract, passed, convertAdjustmentToCrossImps, isValidCrossImps, scoreContainsAdjustment, convertScoreToImps, substituteSuitSymbol, matchPointPercentage } from './scoring.mjs';
import { hideAllPopups, showNames, hide } from './ui-popups.mjs';
import { isIndividual, playerSeat, sidePlayers, playerName, sideNames } from './participants.mjs';
import { dealHighCardPoints } from './board-statistics.mjs';

export function comparePositions(a,b)
{
	if (Number.isNaN(a)&&!Number.isNaN(b)) return 1;
	if (Number.isNaN(b)&&!Number.isNaN(a)) return -1;
	if (Number.isNaN(a)&&Number.isNaN(b)) return 0;
	a = Number(a);
	b = Number(b);
	if (a>b) return 1;
	else if (a<b) return -1;
	else return 0;
}

export function getPairObject(pair,direction,rankNS,rankEW)
{
	var sessInfo = getSessionInfo();
	var i;

	if ((direction==1)||sessInfo.singleWinner)
	{
		for (i=0;i<rankNS.length;i++)
			if (rankNS[i].pair==pair) return rankNS[i];
	}

	if (direction==2)
	{
		for (i=0;i<rankEW.length;i++)
			if (rankEW[i].pair==pair) return rankEW[i];
	}

	return null;
}

export function checkForUniquePairNumbers()
{
		// N.B This function should only be called for Teams events

	var pairs = g_travellers.event.participants.pair;
	var i;

	if (g_uniquePairNumbers==="")
	{
		var singleWinner = true;	// By default assume pair numbers are unique

			// Check whether pair numbers are unique
		var checkKeys = [];

		for (i=0;i<pairs.length;i++)
			if (typeof checkKeys[pairs[i].pair_number] === 'undefined')
			{
				checkKeys[pairs[i].pair_number] = 1;
			}
			else
			{
				singleWinner = false;
				break;
			}

			// If pair numbers are unique across NS&EW make sure the directions in the pairs array are all recorded as "N"
			// (because the code relies on the fact that for single winner events all pair numbers are recorded as direction "N" in the json file)
		if (singleWinner)
			for (i=0;i<pairs.length;i++)
				pairs[i].direction = "N";

		g_uniquePairNumbers = singleWinner;
	}
	else
		singleWinner = g_uniquePairNumbers;

	return singleWinner;
}

export function getSessionInfo()
{
	if (g_sessInfo!=null) return g_sessInfo;

		// Return number of NS pairs, number of EW pairs, and single winner indicator (in which case all pairs are designated NS)
	var sessInfo = {};
	var i;
	var singleWinner = false;

	var evtype = g_travellers.event.event_type;

	if ((evtype.toUpperCase()=="TEAMS")||(evtype.toUpperCase()=="SWISS_TEAMS"))
		g_eventType = "Teams";
	else if (isIndividual())
		g_eventType = "Individual";
	else
		g_eventType = "Paarturnier";

	var pairs = g_travellers.event.participants.pair;

		// For Teams, treat as a two winner event, because there are two pairs with the same number
	if ((g_travellers.event.winner_type==1)&&(g_eventType!="Teams"))
		singleWinner = true;
	else if (g_eventType=="Teams")
	{
			// For teams we use same code as for 2 winner or single winner pairs events depending whether or not
			// the pair numbers are unique across NS and EW. In either case we produce a single cross imps ranking list
			// even if pairs always play in the same direction.
		singleWinner = checkForUniquePairNumbers();
	}

	var percentPresent = false;

	for (i=0;i<pairs.length;i++)
	{
		if (pairs[i].percentage!="")
		{
			if (pairs[i].percentage.charAt(0)=="-")	// Heuristic to cope with Scorebridge
			{
				g_scoring = "IMP";
				percentPresent = false;
				break;
			}
			else
				percentPresent = true;	// Carry on with the loop in case a negative "percentage" is encoutered.
		}
	}

	g_validPercentageFields = percentPresent;

	if (g_validPercentageFields)
		g_scoring = "MatchPoints";
	else
	{
		if (g_eventType!="Teams")	// If Teams, defer until cross-imps have been calculated
			calculateMaxImps();

		if (g_scoring!="IMP")
			g_scoring = "VP";
	}

	sessInfo.singleWinner = singleWinner;

	g_sessInfo = sessInfo;
	return sessInfo;
}

export function addRankPositions(data)
{
	var i;

	for (i=0;i<data.length;i++)
	{
		data[i].samePosition = "";
	}

	var sameCount = 0;
	var ximpsPos = 1;

	for (i=0;i<data.length;i++)
	{
		if (i==0)
			data[i].crossImpsPosition = g_travellers.event.ranking_method=="VICTORY_POINTS" ?
				data[i].position : ximpsPos;

		if (i>0)
		{
			if (g_eventType!="Teams")
			{
				if (data[i].position==data[i-1].position)
				{
					data[i].samePosition = "=";
					data[i-1].samePosition = "=";
				}
			}
			else
			{
				if (data[i].boardsPlayed>0)
				{
					if (g_travellers.event.ranking_method=="VICTORY_POINTS")
					{
						data[i].crossImpsPosition = data[i].position;
						if (data[i].position==data[i-1].position)
						{
							data[i-1].crossImpsPosition = data[i-1].position;
							data[i].samePosition = "=";
							data[i-1].samePosition = "=";
						}
					}
					else if (Number(data[i].crossImpsPerBoard.toFixed(2))==Number(data[i-1].crossImpsPerBoard).toFixed(2))
					{
						data[i].crossImpsPosition = ximpsPos;
						data[i].samePosition = "=";
						data[i-1].samePosition = "=";
						sameCount++;
					}
					else
					{
						ximpsPos += 1 + sameCount;
						data[i].crossImpsPosition = ximpsPos;
						sameCount = 0;
					}
				}
			}
		}
	}
}

export function sortRanking(orderByRank)
{
		// This function sorts entries either by position in ranking, or by pair number order.
	if (g_rankInfo==null) return;

	if (orderByRank) // sort by position
	{
		if (g_eventType!="Teams")
		{
			g_rankInfo.rankNS.sort(function(a,b){
						return comparePositions(a.position,b.position);
				});

			g_rankInfo.rankEW.sort(function(a,b){
						return comparePositions(a.position,b.position);
				});
		}
		else
		{
			if (g_travellers.event.ranking_method=="VICTORY_POINTS")
				g_rankInfo.rankNS.sort(function(a,b){
					return comparePositions(a.position,b.position);
				});
			else
				g_rankInfo.rankNS.sort(function(a,b){
					if (b.crossImpsPerBoard>a.crossImpsPerBoard) return 1;
					else if (b.crossImpsPerBoard<a.crossImpsPerBoard) return -1;
					else return 0;
				});

			if (g_travellers.event.ranking_method=="VICTORY_POINTS")
				g_rankInfo.rankEW.sort(function(a,b){
					return comparePositions(a.position,b.position);
				});
			else
				g_rankInfo.rankEW.sort(function(a,b){
					if (b.crossImpsPerBoard>a.crossImpsPerBoard) return 1;
					else if (b.crossImpsPerBoard<a.crossImpsPerBoard) return -1;
					else return 0;
				});

			if (g_travellers.event.ranking_method=="VICTORY_POINTS")
				g_rankInfo.rankCombined.sort(function(a,b){
					return comparePositions(a.position,b.position);
				});
			else
				g_rankInfo.rankCombined.sort(function(a,b){
					if (b.crossImpsPerBoard>a.crossImpsPerBoard) return 1;
					else if (b.crossImpsPerBoard<a.crossImpsPerBoard) return -1;
					else return 0;
				});
		}
	}
	else	// sort by pair number
	{
		g_rankInfo.rankNS.sort(function(a,b){
					return comparePairNumbers(a.pair,b.pair);
			});

		g_rankInfo.rankEW.sort(function(a,b){
					return comparePairNumbers(a.pair,b.pair);
			});

		g_rankInfo.rankCombined.sort(function(a,b){
					return comparePairNumbers(a.pair,b.pair);
			});
	}
}

export function getRankingInfo()
{
	if (g_rankInfo!=null)
		return g_rankInfo;

	var sessInfo = getSessionInfo();

	var pairs = g_travellers.event.participants.pair;

	var rankNS = [];
	var rankEW = [];
	var rankCombined = [];		// Used for Teams event re-scored as Cross Imps

	var i,j;
	var maxPlayed = 0;	// Max boards played by any pair.

	for (i=0;i<pairs.length;i++)
	{
		var pair = pairs[i].pair_number;

		if ((pair!="")&&(pair!=null))
		{
			var data = {};

			data.plusMpts =0;
			data.minusMpts = 0;

			if ((typeof pairs[i].totalCrossImps)!="undefined")
			{
				data.totalCrossImps = Number(pairs[i].totalCrossImps);
				data.crossImpsPerBoard = pairs[i].crossImpsPerBoard;
			}

			data.boardsPlayed = 0;
			data.crossImpsBoardsPlayed = pairs[i].crossImpsBoardsPlayed;	// In a Teams event, sometimes some boards are excluded from cross-imps calculations
			data.pair = pairs[i].pair_number;

			try {
				var cpos = Number((pairs[i].place + "").replace(/\=/g,""));	// Position in Ranking Table
				data.position = cpos;
			} catch (e) {};

			data.percentage = pairs[i].percentage;
			data.total_score = pairs[i].total_score;
			data.club_points = pairs[i].club_points;
			if (Object.prototype.hasOwnProperty.call(pairs[i],"bbo_points"))
				data.bbo_points = pairs[i].bbo_points;

			if ((pairs[i].direction)=="N")
				data.direction = 1;
			else
				data.direction = 2;

			data.dd = {};
			data.boardsSeen = {};

			if ((pairs[i].direction=="N")||sessInfo.singleWinner)
				rankNS[rankNS.length] = data;
			else
				rankEW[rankEW.length] = data;
		}
	}

	for (i=0;i<g_travellers.event.board.length;i++)
	{
		var tlines = g_travellers.event.board[i].traveller_line;

		for (j=0;j<tlines.length;j++)
		{
			var tline = tlines[j];
			var pairNS = tline.ns_pair_number;
			var pairEW = tline.ew_pair_number;

			if (played(tline))
			{
				if (isIndividual())
				{
					for (const seat of ["N","E","S","W"])
					{
						const entry = getPairObject(tline.player_numbers[seat],1,rankNS,rankEW);
						if (!entry) throw new Error("Unknown individual player " + tline.player_numbers[seat]);
						const score = Number(tline.player_match_points[seat]);
						const maximum = tline.match_points_max != null ?
							Number(tline.match_points_max) : Number(tline.ns_match_points) + Number(tline.ew_match_points);
						entry.plusMpts += score;
						entry.minusMpts += maximum - score;
						const boardKey = String(i);
						if (!entry.boardsSeen[boardKey])
						{
							entry.boardsSeen[boardKey] = true;
							entry.boardsPlayed++;
						}
						maxPlayed = Math.max(maxPlayed,entry.boardsPlayed);
					}
					continue;
				}
					// Note nsObj and ewObj will both be from rankNS array if singleWinner event
				var nsObj = getPairObject(pairNS,1,rankNS,rankEW);
				var ewObj = getPairObject(pairEW,2,rankNS,rankEW);

				if ((nsObj!=null)&&(ewObj!=null))
				{
					nsObj.plusMpts += Number(tline.ns_match_points);
					nsObj.minusMpts += Number(tline.ew_match_points);
					var boardKey = i + ":" + pairNS;
					if (!nsObj.boardsSeen[boardKey])
					{
						nsObj.boardsSeen[boardKey] = true;
						nsObj.boardsPlayed++;
					}

					if (nsObj.boardsPlayed>maxPlayed) maxPlayed = nsObj.boardsPlayed;

					ewObj.plusMpts += Number(tline.ew_match_points);
					ewObj.minusMpts += Number(tline.ns_match_points);
					boardKey = i + ":" + pairEW;
					if (!ewObj.boardsSeen[boardKey])
					{
						ewObj.boardsSeen[boardKey] = true;
						ewObj.boardsPlayed++;
					}
					if (ewObj.boardsPlayed>maxPlayed) maxPlayed = ewObj.boardsPlayed;
				}
			}
		}
	}

	if (g_scoring!="IMP")
	{
		for (const entry of rankNS.concat(rankEW))
		{
			entry.percent = (100*entry.plusMpts)/(entry.plusMpts + entry.minusMpts);
			if (g_eventType!="Teams" && entry.boardsPlayed>0 && entry.boardsPlayed<maxPlayed)
			{
				const missing = maxPlayed - entry.boardsPlayed;
				if (isIndividual())
				{
					entry.plusMpts *= maxPlayed / entry.boardsPlayed;
					entry.minusMpts *= maxPlayed / entry.boardsPlayed;
				}
				else
				{
					// Round each average board award as in the tournament scoring export.
					entry.plusMpts += missing * Math.round(10*entry.plusMpts/entry.boardsPlayed)/10;
					entry.minusMpts += missing * Math.round(10*entry.minusMpts/entry.boardsPlayed)/10;
				}
			}
		}
	}

	var nsHigh = -65535;
	var nsLow = 65535;
	var ewHigh = -65535;
	var ewLow = 65535;

		// Calculate percentages, and high/low points for all positions
	for (i=0;i<rankNS.length;i++)
	{
		if (g_scoring=="IMP")
		{
			rankNS[i].plusMpts = (maxPlayed*rankNS[i].plusMpts)/rankNS[i].boardsPlayed;
			rankNS[i].minusMpts = (maxPlayed*rankNS[i].minusMpts)/rankNS[i].boardsPlayed;
			rankNS[i].percent = (100*rankNS[i].plusMpts)/g_maxImps;
		}

		rankNS[i].percent = Math.round(100*rankNS[i].percent)/100;

		if (rankNS[i].plusMpts>nsHigh) nsHigh = rankNS[i].plusMpts;
		if (rankNS[i].plusMpts<nsLow) nsLow = rankNS[i].plusMpts;
	}

	for (i=0;i<rankEW.length;i++)
	{
		if (g_scoring=="IMP")
		{
			rankEW[i].plusMpts = (maxPlayed*rankEW[i].plusMpts)/rankEW[i].boardsPlayed;
			rankEW[i].minusMpts = (maxPlayed*rankEW[i].minusMpts)/rankEW[i].boardsPlayed;
			rankEW[i].percent = (100*rankEW[i].plusMpts)/g_maxImps;
		}

		rankEW[i].percent = Math.round(100*rankEW[i].percent)/100;

		if (rankEW[i].plusMpts>ewHigh) ewHigh = rankEW[i].plusMpts;
		if (rankEW[i].plusMpts<nsLow) ewLow = rankEW[i].plusMpts;
	}

	var highMpts,lowMpts;

	if (ewHigh>nsHigh) highMpts = ewHigh;
	else highMpts = nsHigh;

	if (ewLow<nsLow) lowMpts = ewLow;
	else lowMpts = nsLow;

	if (g_scoring=="IMP")
	{
		for (i=0;i<rankNS.length;i++)
		{
			rankNS[i].percent = (100*(rankNS[i].plusMpts - lowMpts))/(highMpts-lowMpts);
		}

		for (i=0;i<rankEW.length;i++)
		{
			rankEW[i].percent = (100*(rankEW[i].plusMpts - lowMpts))/(highMpts-lowMpts);
		}
	}

	if (g_eventType=="Teams")
	{
			// Generate conbined array, but only include entries where crossImpsPerBoard is defined.
			// Otherwise, it means the pair did not play any boards so should not be included.
		var offset = 0;

		for (i=0;i<rankNS.length;i++)
			if ((typeof rankNS[i].crossImpsPerBoard)!="undefined")
			{
				rankCombined[offset] = rankNS[i];
				offset++;
			}

		for (i=0;i<rankEW.length;i++)
			if ((typeof rankEW[i].crossImpsPerBoard)!="undefined")
			{
				rankCombined[offset] = rankEW[i];
				offset++;
			}
	}

	var rankInfo = {};
	rankInfo.sessInfo = sessInfo;
	rankInfo.rankNS = rankNS;
	rankInfo.rankEW = rankEW;
	rankInfo.rankCombined = rankCombined;
	rankInfo.maxPlayed = maxPlayed;		// Max boards played by any pair.
	rankInfo.highMpts = highMpts;
	rankInfo.lowMpts = lowMpts;

	g_rankInfo = rankInfo;

	sortRanking(true);	// Sort by rank before adding the rank positions to the elements

	if (g_eventType!="Teams")
	{
		addRankPositions(rankInfo.rankNS);
		addRankPositions(rankInfo.rankEW);
	}
	else
	{
		addRankPositions(rankInfo.rankCombined);
	}

	return rankInfo;
}

export function getPlayerInfo(pair,direction)
{
		// Gets player information for the current pair from the travellers record, using the information
		// passed to index.html in the pair_number and direction fields.
	var info = {};
	var pair_found = false;
	var pairs = g_travellers.event.participants.pair;
	var player1 = "";
	var player2 = "";
	var singleWinner = true;

	var i;

		// First check whether it;s a single winner movement (in which case pair numbers are unique but a particular
		// pair may sometimes be NS and sometimes EW
	var sessInfo = getSessionInfo();
	singleWinner = sessInfo.singleWinner;

	for (i=0;i<pairs.length;i++)
	{
		if (((pairs[i].direction=="N")&&((direction==1)||singleWinner))&&pair==pairs[i].pair_number)
		{
			pair_found = true;
			player1 = pairs[i].player[0].player_name;
			player2 = isIndividual() ? "" : pairs[i].player[1].player_name;
			break;
		}
		else if (((pairs[i].direction=="E")&&((direction==2)||singleWinner))&&pair==pairs[i].pair_number)
		{
			pair_found = true;
			player1 = pairs[i].player[0].player_name;
			player2 = isIndividual() ? "" : pairs[i].player[1].player_name;
			break;
		}
	}

	if (pair_found)
	{
		if (player1==null) player1 = "noname noname";
		if (player2==null) player2 = "noname noname";
		info.player1 = player1;
		info.player2 = player2;
		info.pair_found = true;
		info.pair_number = pair;
		info.pair_index = i;	// Index to entry for this pair in g_travellers.event.participants.pair;
		info.direction = direction;	// Only relevant here if not single winner movement.
		info.singleWinner = singleWinner;
	}
	else
		info.pair_found = false;	// error

	return info;
}

export function checkInitialDirection(pair)
{
	var i;
	var pairs = g_travellers.event.participants.pair;
	var found = false;

	for (i=0;i<pairs.length;i++)
	{
		if (pairs[i].direction=="E") // the data distinguishes between pairs who started NS and EW
		{
			found = true;
			break;
		}
	}

	if (found)
	{
		for (i=0;i<pairs.length;i++)
		{
			if (pair==pairs[i].pair_number)
			{
				return pairs[i].direction;
			}
		}
	}

	return null;
}

export function getTlineForPair(boardIndex,info)
{
		// Return traveller line containing data for this pair playing this board. Also returns direction in which
		// the pair were sitting when playing the board. Returns null if the pair didn't play this board.
	var k;
	var result = {};

	var tindex = getTravIndex(boardIndex);

	if (tindex==null) return null;

	var tlines = g_travellers.event.board[tindex].traveller_line;

	for (k=0;k<tlines.length;k++)
	{
		var tline = tlines[k];
		var x = tline.ns_pair_number;
		if (isIndividual())
		{
			const seat = playerSeat(tline,info.pair_number);
			if (seat) return {direction: seat=="N" || seat=="S" ? 1 : 2, tline};
			continue;
		}

		if (((info.pair_number==tline.ns_pair_number)&&((info.direction==1)||info.singleWinner)))
		{
			result.direction = 1;
			result.tline = tline;
			return result;
		}
		else if (((info.pair_number==tline.ew_pair_number)&&((info.direction==2)||info.singleWinner)))
		{
			result.direction = 2;
			result.tline = tline;
			return result;
		}
	}

	return null;
}

export function showRanking()
{
	var str = g_title;

	var sessInfo = getSessionInfo();

		// If all pair numbers are recorded as NS pairs, then pair numbers are unique, so we can tell which direction they played
	if ((g_eventType=="Teams")&&!sessInfo.singleWinner)
		str = str + "<br><span style=\"font-size;12px;color:#ff4444;\">Calculated cross imp ranking for individual pairs (assumes NS and EW pairs do not switch direction during the event)</span>";

	const clean = DOMPurify.sanitize(str, { RETURN_DOM_FRAGMENT: true });
	document.getElementById("titleText").replaceChildren(clean); //innerHTML = str;
	$("#ranking").show();
	$("#rcheckdiv").show();
}

export function hideRanking()
{
	const clean = DOMPurify.sanitize(g_title, { RETURN_DOM_FRAGMENT: true });
	document.getElementById("titleText").replaceChildren(clean); //innerHTML = g_title;
	
	$("#ranking").hide();
	$("#rcheckdiv").hide();
}

export function changeCurrentPair(pair,direction)
{
	getRankingInfo();

	var data = getPairObject(g_hands.pair_number,g_hands.direction,g_rankInfo.rankNS,g_rankInfo.rankEW);

	if (data!=null)
	{
			// find which radio button is checked, out of the direction buttons
		var button = document.getElementById("pdiroptNW");
		if (button.checked)
			data.dirChoice = button;
		else
		{
			button = document.getElementById("pdiroptNE");
			if (button.checked) data.dirChoice = button;
			else
			{
				data.dirChoice = document.getElementById("pdiroptSE");
			}
		}
	}

	g_hands.pair_number = pair;
	g_hands.direction = direction;

	data = getPairObject(g_hands.pair_number,g_hands.direction,g_rankInfo.rankNS,g_rankInfo.rankEW);

		// Possibly direction is incorrect, so reverse it. If caller consistently supplies wrong direction, but same pair number range is used
		// NS and EW, then this cannot be detected.
	if (data==null)
	{
		if (g_hands.direction==1) g_hands.direction = 2;
		else g_hands.direction = 1;

		data = getPairObject(g_hands.pair_number,g_hands.direction,g_rankInfo.rankNS,g_rankInfo.rankEW);
	}

	if (g_currentTraveller!=null)
	{
		g_currow = getRowFromTraveller(g_hands.pair_number,g_hands.direction);
		if (g_currow==-1) g_currow = 0;
	}

	if ((typeof data.dirChoice)!="undefined")
	{
		data.dirChoice.checked = true;
	}
}

export function setClickFunctionForNames(cell,pair,direction)
{
	cell.onclick = function(){log("operation=selectScorecardForNamedPair");changeCurrentPair(pair,direction);setDefaultContracts();setupScorecard();};
}

export function setupRankingTable(table,dir,rankInfo,winners)
{
	var i,j,pairs,cellOffset;
	var info = getPlayerInfo(g_hands.pair_number,g_hands.direction);
	var rangeMax = -32767;
	var rangeMin = 32767;

	if (g_eventType!="Teams")
	{
		if (dir=="NS")
		{
			pairs = rankInfo.rankNS;
		}
		else
		{
			pairs = rankInfo.rankEW;
		}
	}
	else
	{
		pairs = rankInfo.rankCombined;
	}

	var rows = table.rows;

	if ((g_scoring=="IMP")||(g_scoring=="VP"))	// Change Percentage Column Header
	{
		switch(language)
		{
			case "de":
				rows[0].cells[3].textContent = g_scoring=="IMP" ? "IMPs" : "Punkte";
				break;
			default:
				rows[0].cells[3].textContent = g_scoring=="IMP" ? "IMPs" : "Points";
		}

		for (i=0;i<g_travellers.event.participants.pair.length;i++)
		{
			var tvalue;

			if (g_eventType!="Teams")
				tvalue = g_travellers.event.participants.pair[i].total_score;
			else
				tvalue = g_travellers.event.participants.pair[i].total_score;

			if (tvalue!="")
			{
				tvalue =Number(tvalue);

				if (!Number.isNaN(tvalue))
				{
					if (tvalue<rangeMin) rangeMin = tvalue;
					if (tvalue>rangeMax) rangeMax = tvalue;
				}
			}
		}
	}

	var cellOffset = g_eventType!="Teams" && g_validPercentageFields ? 2 : 0;
	const useRankingTotals = g_scoring=="MatchPoints" &&
		g_travellers.event.ranking_method=="MATCH_POINTS";

	if (g_eventType=="Teams")
	{
		rows[0].cells[3].textContent = language=="de" ? "Siegpunkte" : "Victory points";
		rows[0].cells[4].textContent = "CP";
		rows[0].cells[5].textContent = "Bds";
		cellOffset = 2;	// Allow for extra column which has been inserted.
	}

	var shaded = 0;

	for (i=0;i<pairs.length;i++)
	{
		if (pairs[i].boardsPlayed==0) continue;

		table.insertRow(-1);
		var row = table.rows[table.rows.length-1];

		if (shaded!=0)
		{
			row.className = "results_tr_grey";
			shaded = 0;
		}
		else
		{
			shaded = 1;
		}

		for (j=0;j<(g_eventType=="Teams" ? 7 : 6+cellOffset);j++)
		{
			row.insertCell(-1);
		}

		if (g_eventType!="Teams")
			row.cells[0].innerHTML = pairs[i].samePosition + pairs[i].position;
		else
		{
			row.cells[0].innerHTML = pairs[i].samePosition + pairs[i].position;
		}

		row.cells[0].style.textAlign = "right";

		row.cells[1].innerHTML = pairs[i].pair;
		if (g_eventType!="Teams") row.cells[1].style.textAlign = "right";

		var direction = 1;

		if (dir=="EW") direction = 2;

		if (g_eventType!="Teams")
		{
			if (((dir=="NS")&&((info.direction==1)||info.singleWinner))&&pairs[i].pair==info.pair_number)
			{
				row.cells[2].style.backgroundColor = "pink";
			}

			if (((dir=="EW")&&(info.direction==2))&&pairs[i].pair==info.pair_number)
			{
				row.cells[2].style.backgroundColor = "pink";
			}
		}
		else
		{
			if ((pairs[i].pair==info.pair_number)&&(pairs[i].direction==g_hands.direction))
				row.cells[2].style.backgroundColor = "pink";
		}

		var pairInfo = getPlayerInfo(pairs[i].pair,pairs[i].direction);

		setClickFunctionForNames(row.cells[2],pairs[i].pair,pairs[i].direction);
		if (isIndividual()) row.cells[2].textContent = pairInfo.player1;
		else row.cells[2].innerHTML = pairInfo.player1 + " & " + pairInfo.player2;
		row.cells[2].style.textAlign="left";
		row.cells[2].className = "myLink";

		if (g_eventType!="Teams")
		{
			if (g_validPercentageFields)
			{
				const total = useRankingTotals &&
					pairs[i].total_score!=="" ? pairs[i].total_score : pairs[i].plusMpts;
				row.cells[3].textContent = Number(total).toFixed(1);
				row.cells[3].style.textAlign = "right";
				row.cells[4].textContent = pairs[i].percentage==="" ? "" : Number(pairs[i].percentage).toFixed(1);
				row.cells[4].style.textAlign = "right";
				const awardPoints = Object.prototype.hasOwnProperty.call(pairs[i],"bbo_points")
					? pairs[i].bbo_points : pairs[i].club_points;
				const points = Number(awardPoints);
				row.cells[5].textContent = Number.isFinite(points) && points!==0 ? String(awardPoints) : "";
				row.cells[5].style.textAlign = "right";
			}
			else
				row.cells[3].innerHTML = Number(pairs[i].total_score).toFixed(2);
		}
		else
		{
			row.cells[3].innerHTML = Number(pairs[i].total_score).toFixed(2);
			row.cells[3].style.textAlign = "right";
			const clubPoints = Number(pairs[i].club_points);
			row.cells[4].textContent = Number.isFinite(clubPoints) && clubPoints!==0 ? String(pairs[i].club_points) : "";
			row.cells[4].style.textAlign = "right";
			row.cells[5].innerHTML = pairs[i].crossImpsBoardsPlayed;
			row.cells[5].style.textAlign = "right";
			row.cells[5].style.borderRight = "1px solid black";
		}

		var backColor = "#6666FF";

		if ((g_validPercentageFields)&&(g_eventType!="Teams"))	// Sometimes percentage field is erroneously non-blank for Teams
		{
			const percent = useRankingTotals && pairs[i].percentage!=="" ?
				Number(pairs[i].percentage) : pairs[i].percent;
			var width = (100*percent.toFixed(0))/100;
			width = width + "px";
			var pbar = "<div style=\"float:left;align:left;width:100px;min-width;100px;max-width:100px;height:16px;border:none;background-color:white;\">";
			pbar = pbar + "<div style=\"float:left;position:absolute:top:0px;left:0px;height:100%;width:" + width + ";min-width:" + width + ";max-width:" + width + ";background-color:" + backColor + ";\">";
			pbar = pbar + "</div></div>";

			row.cells[4+cellOffset].style.minWidth = "100px";
			row.cells[4+cellOffset].innerHTML = pbar;
			row.cells[4+cellOffset].style.backgroundColor = "white";
		}
		else if (g_eventType!="Teams")
		{
			var width;

			width = (100*(pairs[i].total_score - rangeMin).toFixed(0))/(rangeMax - rangeMin);

			if (width<1) width = 1;	// Fudge factor so that we always see a minimal bar (otherwise bar chart looks as though entry is missing)

			width = width + "px";
			var pbar = "<div style=\"float:left;align:left;width:100px;min-width;100px;max-width:100px;height:16px;border:none;background-color:white;\">";
			pbar = pbar + "<div style=\"float:left;position:absolute:top:0px;left:0px;height:100%;width:" + width + ";min-width:" + width + ";max-width:" + width + ";background-color:" + backColor + ";\">";
			pbar = pbar + "</div></div>";

			row.cells[4+cellOffset].style.minWidth = "100px";
			row.cells[4+cellOffset].innerHTML = pbar;
			row.cells[4+cellOffset].style.backgroundColor = "white";

		}

		var nboards = pairs[i].boardsPlayed;
		var pbar = "<div style=\"float:left;align:left;width:141px;min-width;141px;max-width:141px;height:16px;border:none;background-color:white;\">";

		var dd = pairs[i].dd;

			// Teams count both tables per board, so scale by the counted results to keep the bars within 140px
		var ddTotal = dd.ddOverH + dd.ddEqualsH + dd.ddUnderH + dd.ddUnknown;
		if (ddTotal>0) nboards = ddTotal;

		var backColor = "#00CC00";	// Green
		var width = (140*dd.ddOverH)/(nboards);
		width = width + "px";
		pbar = pbar + "<div style=\"float:left;position:absolute:top:0px;left:0px;height:100%;width:" + width + ";min-width:" + width + ";max-width:" + width + ";background-color:" + backColor + ";\"></div>";


		var backColor = "#88FF88";	// Light Green
		var width = (140*dd.ddEqualsH)/(nboards);
		width = width + "px";
		pbar = pbar + "<div style=\"float:left;position:absolute:top:0px;left:0px;height:100%;width:" + width + ";min-width:" + width + ";max-width:" + width + ";background-color:" + backColor + ";\"></div>";

		var backColor = "#FF0000";	// Red
		var width = (140*dd.ddUnderH)/(nboards);
		width = width + "px";
		pbar = pbar + "<div style=\"float:left;position:absolute:top:0px;left:0px;height:100%;width:" + width + ";min-width:" + width + ";max-width:" + width + ";background-color:" + backColor + ";\"></div>";

		var backColor = "#ccccff";	// Light Blue
		var width = (140*dd.ddUnknown)/(nboards);
		width = width + "px";
		pbar = pbar + "<div style=\"float:left;position:absolute:top:0px;left:0px;height:100%;width:" + width + ";min-width:" + width + ";max-width:" + width + ";background-color:" + backColor + ";\"></div>";

		pbar = pbar + "</div>";

		const ddColumn = g_eventType=="Teams" ? 6 : 5+cellOffset;
		row.cells[ddColumn].style.minWidth = "100px";
		row.cells[ddColumn].innerHTML = pbar;
		row.cells[ddColumn].style.backgroundColor = "white";
	}
}

export function ddComparisonAll()
{
	var i,j,k;
	var rankInfo = getRankingInfo();
	var singleWinner = rankInfo.sessInfo.singleWinner;

	var ddNS = [];
	var ddEW = [];

	for (i=0;i<rankInfo.rankNS.length;i++)
	{
		var data = {};
		data.pair = rankInfo.rankNS[i].pair;
		data.ddUnderH = 0;
		data.ddOverH = 0;
		data.ddEqualsH = 0
		data.ddUnknown = 0;
		ddNS[data.pair] = data;
	}

	for (i=0;i<rankInfo.rankEW.length;i++)
	{
		var data = {};
		data.pair = rankInfo.rankEW[i].pair;
		data.ddUnderH = 0;
		data.ddOverH = 0;
		data.ddEqualsH = 0;
		data.ddUnknown = 0;
		ddEW[data.pair] = data;
	}

		// Fill in contract, lead card, declarer in all hand records.
	for (j=0;j<g_hands.boards.length;j++)
	{
		for (i=0;i<g_travellers.event.board.length;i++)
		{
			if (g_travellers.event.board[i].board_no==g_hands.boards[j].board)
			{
				var tlines = g_travellers.event.board[i].traveller_line;

				for (k=0;k<tlines.length;k++)
				{
					var tline = tlines[k];
					if (isIndividual())
					{
						const makeable = tline.tricks!=="" ?
							getMakeableTricksForContract(j,tline.contract,tline.played_by) : -1;
						let declarerDifference = Number(tline.tricks) - makeable;
						const etf = document.getElementById("ETFMode");
						if (makeable>=0 && etf?.selectedIndex==1)
						{
							const leadTricks = getMakeableTricksForLead(j,tline);
							if (leadTricks!=null) declarerDifference = Number(tline.tricks) - leadTricks;
						}
						for (const seat of ["N","E","S","W"])
						{
							const data = ddNS[tline.player_numbers[seat]];
							if (!data) throw new Error("Unknown individual player " + tline.player_numbers[seat]);
							if (makeable<0)
							{
								if (played(tline)) data.ddUnknown++;
								continue;
							}
							const sameSide = (seat=="N" || seat=="S") ==
								(tline.played_by=="N" || tline.played_by=="S");
							const difference = sameSide ? declarerDifference : -declarerDifference;
							if (difference==0) data.ddEqualsH++;
							else if (difference<0) data.ddUnderH++;
							else data.ddOverH++;
						}
						continue;
					}

					var ddUnknown = true;

					if (tline.tricks!="")
					{
						var ddmakeable = getMakeableTricksForContract(j,tline.contract,tline.played_by);

						if (ddmakeable>=0)
						{
							ddUnknown = false;

							var declarerOverTricks = tline.tricks - ddmakeable;
							var defenceOverTricks = -declarerOverTricks;
							var relTricks = tline.tricks - ddmakeable;

							var ETFMode = document.getElementById("ETFMode");

							if (ETFMode!=null)
							{
								if (ETFMode.selectedIndex==1)
								{
									var ltricks = getMakeableTricksForLead(j,tline);

									if (ltricks!=null)
										declarerOverTricks = tline.tricks - ltricks;
								}
							}

							var nsDeclarer = true;

							if ((tline.played_by=="E")||(tline.played_by=="W"))
								nsDeclarer = false;

							var pair = tline.ns_pair_number;
							var nsOverTricks = declarerOverTricks;

							if (!nsDeclarer) nsOverTricks = defenceOverTricks;

							if (nsOverTricks==0) ddNS[pair].ddEqualsH++;
							else if (nsOverTricks<0) ddNS[pair].ddUnderH++;
							else ddNS[pair].ddOverH++;

							pair = tline.ew_pair_number;
							var ewOverTricks = declarerOverTricks;

							if (nsDeclarer) ewOverTricks = defenceOverTricks;

							if (singleWinner)
							{
								if (ewOverTricks==0) ddNS[pair].ddEqualsH++;
								else if (ewOverTricks>0) ddNS[pair].ddOverH++;
								else ddNS[pair].ddUnderH++;
							}
							else
							{
								if (ewOverTricks==0) ddEW[pair].ddEqualsH++;
								else if (ewOverTricks>0) ddEW[pair].ddOverH++;
								else ddEW[pair].ddUnderH++;
							}
						}
					}

					if (played(tline)&&ddUnknown)	// Passed, percentage awarded or no data for double dummy contract
					{
						var pair = tline.ns_pair_number;

						if ((typeof ddNS[pair])!="undefined")	// Pair is a valid pair because it's in the ranking table
							ddNS[pair].ddUnknown++;

						pair = tline.ew_pair_number;

						if (!singleWinner)
						{
							if ((typeof ddEW[pair])!="undefined") ddEW[pair].ddUnknown++;
						}
						else
						{
							if ((typeof ddNS[pair])!="undefined") ddNS[pair].ddUnknown++;
						}
					}
				}
			}
		}
	}

	for (i=0;i<rankInfo.rankNS.length;i++)
	{
		rankInfo.rankNS[i].dd = ddNS[rankInfo.rankNS[i].pair];
	}

	for (i=0;i<rankInfo.rankEW.length;i++)
	{
		rankInfo.rankEW[i].dd = ddEW[rankInfo.rankEW[i].pair];
	}

	return rankInfo;
}

export function checkHigherScoringPairs(traveller,prow,direction)
{
	var i,j;
	var result = {};
	var dirs = "NSEW";
	var suits = "CDHSN";
	result.playedSameSuit = 0;
	result.moreTricks = 0;
	result.moreTricksAtSameLevel = 0;
	result.bidGame = 0;
	result.bidAndMadeGame = 0;
	result.bidSmallSlam = 0;
	result.bidAndMadeSmallSlam = 0;
	result.bidGrandSlam = 0;
	result.bidAndMadeGrandSlam = 0;
	result.wereDoubled = 0;
	result.madeDoubled = 0;
	result.otherSuit = 0;
	result.defended = 0;
	result.declarer = 0;
	result.bidLowerLevel = 0;
	result.contractType = 0;
	result.matrix = [];

	for (i=0;i<4;i++)
	{
		result.matrix[i] = [];

		for (j=0;j<5;j++)
			result.matrix[i][j] = 0;
	}

	switch(language)
	{
		case "de":
			var ew = "OW";
			break;
		default:
			var ew = "EW";
	}

	var sign = 1;

	if (direction==2) sign = -1;

	var tline = traveller[prow];
	var score = Number(tline.score);
	var contract = tline.contract;
	var suit = contract.charAt(1);
	var level = Number(contract.charAt(0));
	var tricks = Number(tline.tricks);
	var ourctype = getContractType(contract).ctype;

	result.contractType = ourctype;

	for (i=0;i<traveller.length;i++)
	{
		var curLine = traveller[i];

		if ((i!=prow)&&(curLine.ns_pair_number!=""))
		{
				// was suit and direction the same ?
			var curContract = curLine.contract;
			var curSuit = curLine.contract.charAt(1);
			var curLevel = Number(curLine.contract.charAt(0));
			var curTricks = Number(curLine.tricks);
			var curDirection = 1;

			result.matrix[dirs.indexOf(curLine.played_by)][suits.indexOf(curSuit)]++;

			if (ew.indexOf(curLine.played_by)!=-1)
				curDirection = 2;

			if ((direction==curDirection)&&(suit==curSuit)) result.playedSameSuit++;

			var diff = (Number(curLine.score) - score)*sign;

			if (diff>0)		// they did better, why ?
			{
				result.declarer++;

				if (direction==curDirection)
				{
					if (suit!=curSuit)	// their contract was in a different suit
						result.otherSuit++;
					else
					{
						if (curTricks>tricks)
							result.moreTricks++;

						var cres = getContractType(curContract);
						var ctype = cres.ctype;

						if (ctype==ourctype)
						{
							if (curTricks>tricks) result.moreTricksAtSameLevel++;
						}
						else if (ctype>ourctype)
						{
							if (ctype==1)
							{
								result.bidGame++;

								if (curTricks>=(curLevel+6)) result.bidAndMadeGame++;
							}
							else if (ctype==2)
							{
								result.bidSmallSlam++;

								if (curTricks>=(curLevel+6)) result.bidAndMadeSmallSlam++;
							}
							else
							{
								result.bidGrandSlam++;

								if (curTricks>=(curLevel+6)) result.bidAndMadeGrandSlam++;
							}
						}
						else if ((curContract.indexOf("x")!=-1)||(curContract.indexOf("*")!=-1))
						{
							result.wereDoubled++;

							if (curTricks>=(curLevel+6)) result.madeDoubled++;
						}
						else if (curTricks<=tricks)
						{
							if (curLevel<level)
								result.bidLowerLevel++;
						}
					}
				}
				else
				{
					result.defended++;
				}
			}
		}
	}
	return result;
}

export function getPlayerAndRole(info,tline)
{
	if (isIndividual())
	{
		const seat = playerSeat(tline,info.pair_number);
		if (!seat) return {found:false};
		const direction = seat=="N" || seat=="S" ? 1 : 2;
		const partnerSeat = {N:"S",S:"N",E:"W",W:"E"}[seat];
		const declarer = tline.played_by;
		const declarerPair = direction==1 ? declarer=="N" || declarer=="S" :
			declarer=="E" || declarer=="W";
		const leadSeat = {N:"E",E:"S",S:"W",W:"N"}[declarer];
		return {found:true, tdirection:direction, declarer_pair:declarerPair,
			first:declarerPair ? declarer==seat : leadSeat==seat,
			opp_pair:sidePlayers(tline,direction==1 ? 2 : 1).join("/"),
			partner:tline.player_numbers[partnerSeat], seat};
	}
	var prole = {};
	var found = false;
	var tdirection = 1;
	var declarer_pair = false;
	var first = false;
	var opp_pair;
	var optNE = document.getElementById("pdiroptNE").checked;
	var optNW = document.getElementById("pdiroptNW").checked;
	var optSE = document.getElementById("pdiroptSE").checked;

	if ((info.pair_number==tline.ns_pair_number)&&((info.direction==1)||info.singleWinner))
	{
		found = true;
		tdirection = 1;
		opp_pair = tline.ew_pair_number;

		if ((tline.played_by=="N")||(tline.played_by=="S"))
		{
			declarer_pair = true;

			if (((!info.singleWinner)&&(tline.played_by=="N"))||
				((info.singleWinner)&&optNE&&(tline.played_by=="N"))||
				((info.singleWinner)&&optNW&&(tline.played_by=="N"))||
				((info.singleWinner)&&optSE&&(tline.played_by=="S")))
				first = true;
		}
		else if (((!info.singleWinner)&&(tline.played_by=="W"))||
				((info.singleWinner)&&optNE&&(tline.played_by=="W"))||
				((info.singleWinner)&&optNW&&(tline.played_by=="W"))||
				((info.singleWinner)&&optSE&&(tline.played_by=="E")))
			first = true;
	}
	else if ((info.pair_number==tline.ew_pair_number)&&((info.direction==2)||info.singleWinner))
	{
		found = true;
		tdirection = 2;
		opp_pair = tline.ns_pair_number;

		if ((tline.played_by=="E")||(tline.played_by=="W"))
		{
			declarer_pair = true;

			if (((!info.singleWinner)&&(tline.played_by=="E"))||
				((info.singleWinner)&&optNE&&(tline.played_by=="E"))||
				((info.singleWinner)&&optNW&&(tline.played_by=="W"))||
				((info.singleWinner)&&optSE&&(tline.played_by=="E")))
				first = true;
		}
		else if (((!info.singleWinner)&&(tline.played_by=="N"))||
				((info.singleWinner)&&optNE&&(tline.played_by=="N"))||
				((info.singleWinner)&&optNW&&(tline.played_by=="S"))||
				((info.singleWinner)&&optSE&&(tline.played_by=="N")))
			first = true;
	}

	prole.found = found;
	prole.tdirection = tdirection;
	prole.declarer_pair = declarer_pair;
	prole.first = first;
	prole.opp_pair = opp_pair;

	return prole;
}

export function calculatePairHighCardPoints(boards,hands,info)
{
	var result = {player1:0, player2:0, validBoards:0, excludedBoards:0, unplayedBoards:0};
	var handByBoard = new Map(hands.map(hand => [String(hand.board).split(".").join(""),hand]));
	for (var board of boards)
	{
		var line = board.traveller_line.find(tline => getPlayerAndRole(info,tline).found);
		if (!line) continue;
		if (line.contract=="NP" || !played(line))
		{
			result.unplayedBoards++;
			continue;
		}
		var hand = handByBoard.get(String(board.board_no).split(".").join(""));
		var points = dealHighCardPoints(hand?.Deal);
		if (!points)
		{
			result.excludedBoards++;
			continue;
		}
		var direction = getPlayerAndRole(info,line).tdirection;
		var firstSeat = direction==1
			? (info.singleWinner && document.getElementById("pdiroptSE").checked ? 2 : 0)
			: (info.singleWinner && document.getElementById("pdiroptNW").checked ? 3 : 1);
		result.player1 += points[firstSeat];
		result.player2 += points[(firstSeat+2)%4];
		result.validBoards++;
	}
	return result;
}

export function showPairHighCardPoints(boards,hands,info,displayLanguage = language)
{
	var stats = calculatePairHighCardPoints(boards,hands,info);
	var de = displayLanguage=="de";
	document.getElementById("pairHcpTitle").textContent = de ? "Figurenpunkte" : "High-card points";
	document.getElementById("pairHcpPlayer1").textContent = info.player1;
	document.getElementById("pairHcpPlayer2").textContent = info.player2;
	document.getElementById("pairHcpTotalLabel").textContent = de ? "Summe" : "Total";
	document.getElementById("pairHcpValue1").textContent = stats.validBoards ? stats.player1 : "–";
	document.getElementById("pairHcpValue2").textContent = stats.validBoards ? stats.player2 : "–";
	document.getElementById("pairHcpTotal").textContent = stats.validBoards ? stats.player1+stats.player2 : "–";
	var percent = value => stats.validBoards
		? (100*value/(40*stats.validBoards)).toLocaleString(de ? "de-DE" : "en-GB", {minimumFractionDigits:1, maximumFractionDigits:1}) + " %"
		: "–";
	document.getElementById("pairHcpPercent1").textContent = percent(stats.player1);
	document.getElementById("pairHcpPercent2").textContent = percent(stats.player2);
	document.getElementById("pairHcpPercentTotal").textContent = percent(stats.player1+stats.player2);
	document.getElementById("pairHcpNote").textContent = de
		? stats.validBoards + " berücksichtigte Boards; " + stats.excludedBoards + " ohne vollständige/gültige Kartenverteilung; " + stats.unplayedBoards + " spielfrei oder ohne gespielten Kontrakt. Prozentanteil aller Figurenpunkte der berücksichtigten Boards."
		: stats.validBoards + " boards counted; " + stats.excludedBoards + " without a complete/valid deal; " + stats.unplayedBoards + " sit-outs or without a played contract. Percentages are shares of all high-card points on the counted boards.";
}

export function setupRanking(keepScrollSetting)
{
	g_sessionMode = "ranking";
	setButtonColor();

	hideAllPopups();
	$("#scoreandtraveller").hide();
	$("#scores").hide();
	$("#comparison").hide();
	$("#checkListDiv").hide();
	$("#abuttons").show();

	setCurrentTraveller();

	if (keepScrollSetting===undefined) window.scroll(0,0);

	var sessInfo = getSessionInfo();
	var table = document.getElementById("rankingNS");
	var rows = table.rows;
	var winners = 2;
	var colcount, cellOffset;

	if (sessInfo.singleWinner) winners = 1;

	var rankInfo = getRankingInfo();

	ddComparisonAll();

	switch(language)
	{
		case "de":
			table.rows[0].cells[2].textContent = "Spieler";	// Change column heading that was in event.htm
			break;
		default:
			table.rows[0].cells[2].textContent = "Players";
	}

	table.rows[0].cells[1].textContent = g_eventType=="Teams" ? "Team" :
		isIndividual() ? (language=="de" ? "Nr." : "No.") : (language=="de" ? "Paar" : "Pair");

	while (rows.length>1) table.deleteRow(-1);
	while (rows[0].cells.length>5) rows[0].deleteCell(3);
	rows[0].cells[3].textContent = "%";
	rows[0].cells[3].colSpan = 2;
	cellOffset = 0;

	if (g_eventType=="Teams")
	{
		if (rows[0].cells.length==5)
		{
			rows[0].insertCell(3);
			rows[0].insertCell(3);
		}

		rows[0].cells[3].outerHTML = "<th>Total XImps</th>";
		rows[0].cells[4].outerHTML = "<th title='" + (language=="de" ? "Clubpunkte" : "Club points") + "'>CP</th>";
		cellOffset = 2;	// Allow for extra column which has been inserted.
		rows[0].cells[3 + cellOffset].textContent = "Bds";
		rows[0].cells[3 + cellOffset].colSpan = 1;
	}
	else if (g_validPercentageFields)
	{
		var mpHeader = document.createElement("th");
		mpHeader.textContent = "MP";
		rows[0].insertBefore(mpHeader, rows[0].cells[3]);
		rows[0].cells[4].colSpan = 1;
		const awardHeader = document.createElement("th");
		const hasBboPoints = g_travellers.event.participants.pair.some(pair =>
			Object.prototype.hasOwnProperty.call(pair,"bbo_points"));
		awardHeader.textContent = hasBboPoints
			? (language=="de" ? "BBO Punkte" : "BBO Pts")
			: "CP";
		awardHeader.title = hasBboPoints ? (language=="de" ? "BBO Punkte" : "BBO Points") :
			(language=="de" ? "Clubpunkte" : "Club points");
		rows[0].insertBefore(awardHeader, rows[0].cells[5]);
		const percentageBarHeader = document.createElement("th");
		rows[0].insertBefore(percentageBarHeader, rows[0].cells[6]);
		cellOffset = 2;
	}
	colcount = 6 + cellOffset;

	if ((winners!="1")&&(g_eventType!="Teams"))
	{
			// Add extra heading row (avoids changing event.htm which might cause temporary caching issue)
		table.insertRow(-1);
		var row = table.rows[table.rows.length-1];
		var cell = document.createElement("th");
		row.appendChild(cell);
		row.cells[0].textContent = "North/South";
		row.cells[0].colSpan = colcount;
	}

	setupRankingTable(table,"NS",rankInfo,winners);

	if ((winners!="1")&&(g_eventType!="Teams"))
	{
		table.insertRow(-1);
		var row = table.rows[table.rows.length-1];

		var cell = document.createElement("th");
		row.appendChild(cell);
		cell.colSpan = colcount;
		cell.textContent = "East/West";

		setupRankingTable(table,"EW",rankInfo,winners);
	}

	setupTeamMatchTable();
	setupButlerTable();

	showRanking();
	$("#comparison").hide();
	$("#checkListDiv").hide();
}

export function setupTeamMatchTable()
{
	var container = document.getElementById("teamMatchRanking");
	var table = document.getElementById("teamMatchTable");
	if (!container || !table) return;

	var crossTable = g_travellers && g_travellers.event ? g_travellers.event.cross_table : undefined;
	var teams = crossTable && Array.isArray(crossTable.teams) ? crossTable.teams : [];
	var matches = crossTable && Array.isArray(crossTable.matches) ? crossTable.matches : [];

	table.replaceChildren();

	if ((g_eventType!="Teams")||(teams.length==0)||(matches.length==0))
	{
		container.style.display = "none";
		return;
	}

	var de = language=="de";
	document.getElementById("teamMatchHeading").textContent = de ? "Kreuztabelle" : "Match results";
	table.style.borderCollapse = "collapse";
	var matchPoints = {};
	matches.forEach(function(match)
	{
		matchPoints[match.team1 + ":" + match.team2] = [
			match.team1_points, match.team1_imps, match.team2_points, match.team2_imps
		];
		matchPoints[match.team2 + ":" + match.team1] = [
			match.team2_points, match.team2_imps, match.team1_points, match.team1_imps
		];
	});

	function teamHeader(team, scope)
	{
		var th = document.createElement("th");
		th.scope = scope;
		th.textContent = "Team " + team.team_number;
		th.title = (team.members || []).join("\n");
		th.setAttribute("aria-label", "Team " + team.team_number + (team.members && team.members.length ? ": " + team.members.join("; ") : ""));
		th.style.border = "1px solid black";
		th.style.padding = "6px 8px";
		return th;
	}

	var head = table.createTHead();
	head.className = "t-center";
	var headerRow = head.insertRow(-1);
	var corner = document.createElement("th");
	corner.scope = "col";
	corner.style.border = "1px solid black";
	corner.style.padding = "6px 8px";
	headerRow.appendChild(corner);
	teams.forEach(function(team) { headerRow.appendChild(teamHeader(team, "col")); });

	var body = table.createTBody();
	teams.forEach(function(team, index)
	{
		var row = body.insertRow(-1);
		if (index%2==1) row.className = "results_tr_grey";
		row.appendChild(teamHeader(team, "row"));

		teams.forEach(function(opponent)
		{
			var cell = row.insertCell(-1);
			cell.style.textAlign = "center";
			cell.style.whiteSpace = "normal";
			cell.style.border = "1px solid black";
			cell.style.padding = "6px 8px";
			cell.style.fontSize = "14px";
			if (team.team_number==opponent.team_number)
			{
				cell.textContent = "-";
				return;
			}
			var scores = matchPoints[team.team_number + ":" + opponent.team_number];
			if (!scores || (scores[0]==="") || (scores[1]==="")) return;
			var victoryPoints = document.createElement("span");
			victoryPoints.textContent = Number(scores[0]).toFixed(2) + " : " +
				Number(scores[2]).toFixed(2);
			victoryPoints.style.fontWeight = "bold";
			cell.appendChild(victoryPoints);
			if ((scores[1]!=="")&&(scores[3]!==""))
			{
				cell.appendChild(document.createElement("br"));
				var imps = document.createElement("span");
				imps.textContent = "(" + scores[1] + ":" + scores[3] + ")";
				cell.appendChild(imps);
			}
		});
	});

	container.style.display = "";
}

export function setupButlerTable()
{
	var container = document.getElementById("butlerRanking");
	var table = document.getElementById("butlerTable");
	if (!container || !table) return;

	var butler = g_travellers && g_travellers.event ? g_travellers.event.butler : undefined;
	var pairs = butler && Array.isArray(butler.pairs) ? butler.pairs : [];

	table.replaceChildren();

	if ((g_eventType!="Teams")||(pairs.length==0))
	{
		container.style.display = "none";
		return;
	}

	var de = language=="de";
	document.getElementById("butlerHeading").textContent = de ? "Butlerwertung" : "Butler ranking";

	var head = table.createTHead();
	head.className = "t-center";
	var hrow = head.insertRow(-1);
	[ "Pos", "Team", de ? "Spieler" : "Players", "IMPs", "Bds", de ? "IMPs/Board" : "IMPs/board" ].forEach(function(text)
	{
		var th = document.createElement("th");
		th.textContent = text;
		hrow.appendChild(th);
	});

	var body = table.createTBody();

	pairs.forEach(function(pair, index)
	{
		var row = body.insertRow(-1);
		if (index%2==1) row.className = "results_tr_grey";

		var names = (pair.player || []).map(function(p) { return p.player_name; }).filter(Boolean).join(" / ");
		var direction = pair.direction=="NS" ? "NS" : (de ? "OW" : "EW");
		var tied = pairs.filter(function(p) { return p.position==pair.position; }).length>1;
		var position = (tied ? "=" : "") + pair.position;
		var perBoard = Number(pair.imps_per_board);

		[
			position,
			pair.team_number + " " + direction,
			names,
			String(pair.imps),
			String(pair.boards),
			Number.isFinite(perBoard) ? perBoard.toFixed(2) : ""
		].forEach(function(text, col)
		{
			var cell = row.insertCell(-1);
			cell.textContent = text;
			if (col!=2) cell.style.textAlign = col==1 ? "center" : "right";
		});
	});

	container.style.display = "";
}

export function makeScoreClickFunction(tline)
{
	return function(){var row=this.parentNode;var bd=row.cells[0].innerHTML;log('button=acc2');getCachedAcc(tline);};
}

export function setupScorecard2(table,stable,boards,info,sessInfo,etfRange,sortedBoards)
{
	var j,n;
	var playedInRoleCombined = 0;
	var sumOfPercentCombined = 0;
	var sumOfCrossImpsCombined = 0;
	var crossImpBoardsCombined = 0;
	var etfTotalCombined = 0;
	var etfBoardsCombined = 0;
	var etfAchievedCombined = 0;
	var oppDir;
	var oppInfo;
	var ctx = {};

	g_scorecardContext = [];

	var rows = table.rows;
	var srows = stable.rows;
	while (rows.length>3) table.deleteRow(-1);
	var showMatchPoints = g_eventType!="Teams" && g_scoring!="IMP";
	document.getElementById("scoring9").style.display = showMatchPoints ? "" : "none";
	document.getElementById("scoring9").style.borderRight = "1px solid #aaa";
	document.getElementById("scoring12").style.display = showMatchPoints ? "" : "none";
	document.getElementById("scoring13").style.display = showMatchPoints ? "" : "none";

	var upperLimit;

	var mPlayer1 = info.player1.trim().split(" ");
	if (mPlayer1.length>1) mPlayer1 = mPlayer1[0] + " " + mPlayer1[1].charAt(0); else mPlayer1 = mPlayer1[0];

	var mPlayer2 = info.player2.trim().split(" ");
	if (mPlayer2.length>1) mPlayer2 = mPlayer2[0] + " " + mPlayer2[1].charAt(0); else mPlayer2 = mPlayer2[0];
	if (isIndividual()) mPlayer2 = "Partner";

	if (sortedBoards) upperLimit =1; else upperLimit = 5;

	for (n=0;n<upperLimit;n++)
	{
		var lineCount=0;
		var playedInRole = 0;
		var sumOfPercent = 0;
		var sumOfCrossImps = 0;
		var crossImpBoards = 0;	// Note this number can be fewer than "playedInRole" (some may not count for cross imps in Teams events)
		var etfTotal = 0;
		var etfBoards = 0;
		var etfAchieved = 0;
		var lastOppPair = -1;

		for (j=0;j<boards.length;j++)
		{
			ctx = {};
			var board = boards[j];
			var tlines = board.traveller_line;

			sortTravellerLines(tlines,1);

			ctx.tlines = tlines;

			var i,prole,found,tdirection,dirChars,declarer_pair,first;

			var opp_pair;

			for (i=0;i<tlines.length;i++)
			{
				var tline = tlines[i];

				if (info.pair_found)
				{
					prole = getPlayerAndRole(info,tline);
					found = prole.found;
					tdirection = prole.tdirection;
					declarer_pair = prole.declarer_pair;
					first = prole.first;
					opp_pair = prole.opp_pair;

					if (sessInfo.singleWinner)
					{
						if (tdirection==1) dirChars = " (EW)"; else dirChars = " (NS)"; // Playing direction of opponents
					}
					else
						dirChars = "";

					if (found)
					{
						ctx.row = i;
						ctx.direction = tdirection;

						if ((lineCount==0)&&!sortedBoards)
						{
							table.insertRow(-1);
							var row = table.rows[table.rows.length-1];
							row.insertCell(-1);
							row.cells[0].colSpan = 17;
							row.cells[0].style.backgroundColor = "#FFFF88";
							row.cells[0].style.borderRight = "1px solid #cccccc";

							stable.insertRow(-1);
							var srow = stable.rows[stable.rows.length-1];
							srow.insertCell(-1);
							srow.cells[0].colSpan = 2;
							srow.cells[0].style.backgroundColor = "#FFFF88";
							srow.cells[0].style.borderRight = "1px solid black";
							srow.cells[0].style.textAlign = "center";

							var str;

							switch(language)
							{
								case "de":
									if (n==0)
										str = "Alleinspieler - " + mPlayer1;
									else if (n==1)
										str = "Alleinspieler - " + mPlayer2;
									else if (n==2)
										str = "Gegenspiel - " + mPlayer1 + " spielt aus";
									else if (n==3)
										str = "Gegenspiel - " + mPlayer2 + " spielt aus";
									else
										str = "Durchgepasst oder kein Kontrakt vorhanden";
									break;
								default:
									if (n==0)
										str = "Declarer - " + mPlayer1;
									else if (n==1)
										str = "Declarer - " + mPlayer2;
									else if (n==2)
										str = "Defending - " + mPlayer1 + " on lead";
									else if (n==3)
										str = "Defending - " + mPlayer2 + " on lead";
									else
										str = "Passed, or no contract available";
							}
							if (isIndividual() && n==1)
								str = language=="de" ? "Dummy - Partner ist Alleinspieler" : "Dummy - partner declares";

							row.cells[0].innerHTML = "<span style=\"font-weight:600;\">" + str + "</span>";
							srow.cells[0].innerHTML = "<span style=\"font-weight:bold;\">" + str + "</span>";
						}

						lineCount++;

						if (sortedBoards||(validContract(tline.contract)&&(((n==0)&&declarer_pair&&first)||((n==1)&&declarer_pair&&!first)||((n==2)&&first&&!declarer_pair)||((n==3)&&!first&&!declarer_pair)))||((n==4)&&!validContract(tline.contract)))
						{
							if (played(tline)||sortedBoards)	// Otherwise board was not actually played
							{
								playedInRole++;

								table.insertRow(-1);
								var row = table.rows[table.rows.length-1];

								if (sortedBoards)
									if (opp_pair!=lastOppPair)
									{
										row.style.borderTop = "1px solid #cccccc";
									}

								lastOppPair = opp_pair;

								var k;

								for (k=0;k<16+g_ofs;k++)
								{
									row.insertCell(-1);
								}

								row.cells[0].innerHTML = board.board_no;
								row.cells[0].onclick = function(){log("operation=selectBoardFromScorecard");setLastBoardIndex(getTindexByName(g_hands.boards,this.innerHTML));showComparison();};
								row.cells[0].className = "myLink";

								ctx.board = board.board_no;
								g_scorecardContext[board.board_no] = ctx;

								if (g_currentTraveller!=null)
									if (board.board_no==g_currentTraveller.board_no)
										row.cells[0].style.backgroundColor = "pink";

								if (g_hands.direction==1) oppDir = 2; else oppDir = 1;

								oppInfo = isIndividual() ? sideNames(tline,tdirection==1 ? 2 : 1) :
									getPlayerInfo(opp_pair,oppDir);

								var p1 = oppInfo.player1.trim().split(" ");
								if (p1.length > 1) 
									p1 = p1[0] + " " + p1[1].charAt(0);
								else
									p1 = p1[0];
								
								var p2 = oppInfo.player2.trim().split(" ");
								if (p2.length > 1) 
									p2 = p2[0] + " " + p2[1].charAt(0);
								else
									p2 = p2[0];

								if (isIndividual())
								{
									const opponentSeats = tdirection==1 ?
										[language=="de" ? "O" : "E","W"] : ["N","S"];
									row.cells[1].textContent = "Partner: " +
										playerName(prole.partner) + "\n" +
										p1 + " (" + opponentSeats[0] + ") & " +
										p2 + " (" + opponentSeats[1] + ")";
									row.cells[1].style.whiteSpace = "pre-line";
									for (const cell of row.cells)
										cell.style.borderBottom = "1px solid #cccccc";
								}
								else if (sortedBoards)
									//row.cells[1].innerHTML = opp_pair + dirChars + "<br>(" + p1[0] + " & " + p2[0] + ")";
									row.cells[1].innerHTML = opp_pair + dirChars + "<br>(" + p1 + " & " + p2 + ")";
								else
								{
									row.cells[1].innerHTML = opp_pair;
									row.cells[1].className = "myLink";

									if (tdirection==2)
										row.cells[1].onclick = row.cells[1].onmouseover = function(){showNames(this,1);};
									else
										row.cells[1].onclick = row.cells[1].onmouseover = function(){showNames(this,2);};
								}

								row.cells[1].style.borderRight = "1px solid black";
								row.cells[1].style.textAlign = "middle";

								row.cells[1].onmouseout = function(){
										var popup = document.getElementById("popup_box");
										popup.textContent = "";
										popup.style.display="none";
										$("#popup_box").finish();
									}

								if (validContract(tline.contract))
								{
									var contractLevel = Number(tline.contract.charAt(0));
									var overtricks = tline.tricks - (contractLevel + 6);
								}

								var value;

								var nspts = Number(tline.ns_match_points);
								var ewpts = Number(tline.ew_match_points);
								var score = tline.score;
								var numericScore = score!=null && String(score).trim()!=="" && Number.isFinite(Number(score));
								const adjustedScore = /^A\d{4}$/i.test(String(score));
								row.cells[9+g_ofs].textContent = adjustedScore ? tline.ns_score : numericScore ? (Number(score)>=0 ? String(Number(score)) : "") : (score ?? "");
								row.cells[10+g_ofs].textContent = adjustedScore ? tline.ew_score : numericScore && Number(score)<0 ? String(-Number(score)) : "";
								row.cells[9+g_ofs].style.textAlign = "right";
								row.cells[9+g_ofs].style.borderRight = "1px dashed #aaa";
								row.cells[10+g_ofs].style.textAlign = "right";
								row.cells[10+g_ofs].style.borderRight = "1px solid #aaa";
								var resultColumn = 13+g_ofs;
								row.cells[11+g_ofs].textContent = showMatchPoints ? nspts.toFixed(1) : "";
								row.cells[11+g_ofs].style.display = showMatchPoints ? "" : "none";
								row.cells[11+g_ofs].style.textAlign = "right";
								row.cells[11+g_ofs].style.borderRight = "1px dashed #aaa";
								row.cells[12+g_ofs].textContent = showMatchPoints ? ewpts.toFixed(1) : "";
								row.cells[12+g_ofs].style.display = showMatchPoints ? "" : "none";
								row.cells[12+g_ofs].style.textAlign = "right";
								row.cells[12+g_ofs].style.borderRight = "1px solid #aaa";
								if (showMatchPoints)
									row.cells[(tdirection==1 ? 11 : 12)+g_ofs].style.backgroundColor = "#b8f5a2";

								if (g_scoring!="IMP")
									value = matchPointPercentage(tline,tdirection==2 ? -1 : 1,isIndividual() ? prole.seat : null);
								else
								{
									if (g_eventType!="Teams")
										value = 50*(1 + nspts/g_maxImps);
									else
									{
										if (tdirection==1)	// Played NS
											value = 50*(1 + (Number(tline.crossImpsNS))/g_maxImps);
										else
											value = 50*(1 + (Number(tline.crossImpsEW))/g_maxImps);
									}
								}

								if ((tdirection==2)&&(g_eventType!="Teams") && g_scoring=="IMP") value = 100 - value;
								if (isIndividual())
								{
									const personalPoints = Number(tline.player_match_points[prole.seat]);
									row.cells[(tdirection==1 ? 11 : 12)+g_ofs].textContent = personalPoints.toFixed(1);
								}

								sumOfPercent = sumOfPercent + value;

								if (g_scoring!="IMP")
								{
									value = parseFloat(Math.round(value * 100) / 100).toFixed(0);
									row.cells[resultColumn].innerHTML = value + "%";
								}
								else
								{
									var showResultBars = true;

									if (g_eventType!="Teams")
									{
										if (tdirection==1)
										{
											row.cells[resultColumn].innerHTML = nspts;
											sumOfCrossImps += nspts;	// Add to this total for summary section in case cross imp or aggregate scoring used
											crossImpBoards++;
										}
										else
										{
											row.cells[resultColumn].innerHTML = ewpts;	// Add to this total for summary section in case cross imp or aggregate scoring used
											sumOfCrossImps += ewpts;
											crossImpBoards++;
										}
									}
									else
									{
										if (tdirection==1)
										{
											row.cells[resultColumn].innerHTML = tline.crossImpsNS;
											sumOfCrossImps += Number(tline.crossImpsNS);

											if (tline.crossImpsNS!=="")
												crossImpBoards++;
										}
										else
										{
											row.cells[resultColumn].innerHTML = tline.crossImpsEW;
											sumOfCrossImps += Number(tline.crossImpsEW);

											if (tline.crossImpsEW!=="")
												crossImpBoards++;
										}
									}
								}

								row.cells[resultColumn].style.textAlign = "right";

								try {
									if ((typeof tline.board)!="undefined")
									{
										row.cells[resultColumn].onclick = function(){var row=this.parentNode;var bd=row.cells[0].innerHTML;log('button=acc2');showPlayAnalysis(bd);};
										row.cells[resultColumn].className = "myLink";
									}
								} catch (err) {};

								row.cells[2].style.textAlign = "right";

								var width = (100*value)/100;

								setBars(row.cells,100-width,14+g_ofs,100,"#FF0000","#00FF00",50);

								if (validContract(tline.contract))
								{
									row.cells[2].innerHTML = tline.contract.replaceAll(/C/g,"&#9827;").replaceAll(/D/g,"<span style='color:red'>&#9830;</span>").replaceAll(/H/g,"<span style='color:red'>&#9829;</span>").replaceAll(/S/g,"&#9824;");
									row.cells[3].innerHTML = tline.played_by;

									row.cells[2].style.textAlign = "left";

										//************* change to deal with non-contract (e.g. Passed Out, or Not Played)
									if (tline.tricks!="")
									{
										var overtricks = (tline.tricks - (6 + (Number(tline.contract.charAt(0)))));
										if (overtricks>=0) overtricks = "+" + overtricks;

										if (overtricks!=0)
											row.cells[5+g_ofs].innerHTML = overtricks;
										else
											row.cells[5+g_ofs].textContent = "=";

										row.cells[4+g_ofs].style.textAlign = "right";

										var backColor = "white";

										row.cells[4+g_ofs].innerHTML = tline.tricks;
										row.cells[5+g_ofs].style.textAlign = "right";
										row.cells[5+g_ofs].style.borderRight = "1px solid black";
									}

									if (g_ofs==1)
									{
										setLeadForScorecardRow(j,row,tline,declarer_pair);
										row.cells[4].style.textAlign = "right";
									}

									var hindex = getBoardIndex(j);

									if (hindex!=null)
									{
										if ((typeof g_hands.boards[hindex].DoubleDummyTricks)!="undefined")
										{
											var ntricks2 = getMakeableTricksForContract(hindex,g_hands.boards[hindex].Contract,g_hands.boards[hindex].Declarer);
											var ETFMode = document.getElementById("ETFMode");

											if (ETFMode!=null)
											{
												if (document.getElementById("ETFMode").selectedIndex==1)
												{
													var ltricks = getMakeableTricksForLead(hindex,tline);

													if ((declarer_pair)&&(ltricks!=null))
														if (ltricks!=ntricks2)
															ntricks2 = ltricks;
												}
											}

											backColor = "white";

											if (ntricks2>=0)
											{
												var relDD = tline.tricks - ntricks2;

												if (declarer_pair)
												{
													if (relDD>0) backColor = "#00FF00";
													else if (relDD<0) backColor = "#FF0000";
												}
												else
												{
													relDD = -relDD;
													if (relDD>0) backColor = "#FF0000";
													else if (relDD<0) backColor = "#00FF00";
												}

												if (relDD==0) backColor = "#88FF88";	// Light Green

												etfTotal += relDD;
												etfBoards++;	// Number of boards for which ETF available.

												if (relDD>=0) etfAchieved++;

												var ddStr = relDD.toString();

												if (relDD==0) ddStr = "=";
												else if (relDD>0) ddStr = "+" + relDD;

												row.cells[6+g_ofs].innerHTML = ddStr;
												row.cells[6+g_ofs].style.textAlign = "right";
												row.cells[6+g_ofs].style.borderLeft = "1px solid #cccccc";
												setBars(row.cells,etfRange-Number(relDD),7+g_ofs,2*etfRange,"#FF0000","#00FF00",40);
											}
											else
											{
												setBars(row.cells,etfRange,7+g_ofs,2*etfRange,"#FF0000","#00FF00",40);
												row.cells[6+g_ofs].colSpan = 2;
												row.cells[6+g_ofs].textContent = "No Data";
												row.cells[6+g_ofs].style.borderLeft = "1px solid #cccccc";
												row.deleteCell(7+g_ofs);
											}
										}
										else
										{
											setBars(row.cells,etfRange,7+g_ofs,2*etfRange,"#FF0000","#00FF00",40);
											row.cells[6+g_ofs].colSpan = 2;
											row.cells[6+g_ofs].style.borderLeft = "1px solid #cccccc";
											row.cells[6+g_ofs].textContent = "No Data";
											row.deleteCell(7+g_ofs);
										}
									}
								}
								else
								{
									if (passed(tline))
										row.cells[2].textContent = "Passed";
									else
										row.cells[2].textContent = "N/A";

									row.cells[7+g_ofs].style.backgroundColor = "white";
									row.cells[8+g_ofs].style.backgroundColor = "white";
									row.cells[7+g_ofs].style.borderLeft = "1px solid #CCCCCC";
									row.cells[8+g_ofs].style.borderLeft = "1px solid #CCCCCC";
								}

								row.cells[8+g_ofs].style.borderRight = "1px solid black";

								var ourscore = tline.score;
								var comment = "";
							}

							break;
						}
					}
				}
			}
		}

		playedInRoleCombined += playedInRole;
		sumOfPercentCombined += sumOfPercent;
		sumOfCrossImpsCombined += sumOfCrossImps;
		crossImpBoardsCombined += crossImpBoards;
		etfAchievedCombined += etfAchieved;
		etfBoardsCombined += etfBoards;
		etfTotalCombined += etfTotal;

		if (!sortedBoards) addSummarySection(stable,playedInRole,sumOfPercent,sumOfCrossImps,crossImpBoards,etfAchieved,etfBoards,etfTotal);
	}

	if (!sortedBoards)
	{
		stable.insertRow(-1);
		srow = stable.rows[stable.rows.length-1];
		srow.insertCell(-1);
		srow.cells[0].colSpan = 2;
		srow.cells[0].style.backgroundColor = "#FFFF88";
		srow.cells[0].style.borderRight = "1px solid black";
		srow.cells[0].style.textAlign = "center";

		switch(language)
		{
			case "de":
				str = "<span style=\"font-weight:600;\">" + "Gesamtergebnis:" + "</span>";
				break;
			default:
				str = "<span style=\"font-weight:600;\">" + "Overall Result:" + "</span>";
		}
		srow.cells[0].innerHTML = str;

		addSummarySection(stable,playedInRoleCombined,sumOfPercentCombined,sumOfCrossImpsCombined,crossImpBoardsCombined,etfAchievedCombined,etfBoardsCombined,etfTotalCombined);
	}

	if (sortedBoards) mergeScorecardRows(table,table.rows.length-3,1);

	table.insertRow(-1);
	row = table.rows[table.rows.length-1];
	row.insertCell(-1);
	row.cells[0].colSpan=16+g_ofs;
	row.cells[0].style.whiteSpace = "normal";
	row.cells[0].style.borderTop = "1px solid black";
	row.cells[0].style.borderRight = "1px solid #cccccc";
	switch(language)
	{
		case "de":
			row.cells[0].innerHTML = "<div style=\"max-width:400px;float:left;text-align:left;\"><span style=\"font-size:10px;font-style:italic;\">ETF ist die Zahl der vom aktuellen Paar erzielten Stiche, als Allein- oder Gegenspieler, relativ zur Double Dummy Analyse für einen bestimmten Kontrakt. Angepasstes ETF wird relativ zur Double Dummy Analyse berechnet, bezogen auf das aktuelle Ausspiel der Gegenspieler in einem Kontrakt.</span></div>";
			break;
		default:
			row.cells[0].innerHTML = "<div style=\"max-width:400px;float:left;text-align:left;\"><span style=\"font-size:10px;font-style:italic;\">ETF is the number of tricks made by the current pair, as declarer or defenders, relative to the double dummy target for a particular contract. Adjusted ETF is calculated relative to a revised double dummy target that depends on the actual lead made by the defenders of a contract.</span></div>";
	}

}

export function getTeamBoardResults(event, team)
{
	var groups = new Map();
	event.board.forEach(function(board)
	{
		var ns = board.traveller_line.find(function(line) { return String(line.ns_pair_number)==String(team); });
		var ew = board.traveller_line.find(function(line) { return String(line.ew_pair_number)==String(team); });
		if (!ns && !ew) return;
		var opponent = ns ? ns.ew_pair_number : ew.ns_pair_number;
		var round = (ns || ew).round;
		var key = String(round) + ":" + opponent;
		if (!groups.has(key)) groups.set(key, {round: round, opponent: opponent, boards: []});
		var difference = ns && ew ? Number(ns.score) - Number(ew.score) : null;
		var datum = board.butler_datum;
		groups.get(key).boards.push({
			board: board.board_no, ns: ns, ew: ew,
			difference: difference,
			imps: difference===null ? null : convertScoreToImps(difference, 0),
			datum: datum,
			butlerNS: ns && typeof datum=="number" ? convertScoreToImps(ns.score, datum) : null,
			butlerEW: ew && typeof datum=="number" ? convertScoreToImps(datum, ew.score) : null
		});
	});
	var result = Array.from(groups.values());
	result.forEach(function(group)
	{
		group.boards.sort(function(a,b) { return Number(a.board)-Number(b.board); });
		group.match = (event.team_matches || []).find(function(match)
		{
			return match.round==group.round &&
				((match.home_team==team && match.visiting_team==group.opponent) ||
				(match.visiting_team==team && match.home_team==group.opponent));
		});
	});
	result.sort(function(a,b) { return Number(a.round || 0)-Number(b.round || 0) || Number(a.boards[0].board)-Number(b.boards[0].board); });
	return result;
}

export function setupTeamScorecard()
{
	var de = language=="de";
	var event = g_travellers.event;
	var team = g_hands.pair_number;
	var participant = event.participants.pair.find(function(pair) { return pair.pair_number==team; });
	var table = document.getElementById("teamScoring");
	table.replaceChildren();
	var head = table.createTHead();
	var title = head.insertRow(-1);
	var titleCell = document.createElement("th");
	titleCell.colSpan = 19;
	titleCell.className = "team-scoring-title";
	titleCell.textContent = "Team " + team + " — " + (participant.player || []).map(function(player, index)
	{
		return (index==0 ? "NS: " : (de ? "OW: " : "EW: ")) + player.player_name;
	}).join(" | ");
	title.appendChild(titleCell);
	var groupRow = head.insertRow(-1);
	[["NS",6],[de ? "OW" : "EW",6],
		["Diff.",1],["IMPs",2],[de ? "Datums-score" : "Datum-score",1],[de ? "Butler NS" : "Butler NS",1],[de ? "Butler OW" : "Butler EW",1]].forEach(function(group, index)
	{
		var th = document.createElement("th");
		th.colSpan = group[1];
		if (index==2 || index>=4)
		{
			th.rowSpan = 2;
			th.classList.add("team-scoring-rowspan-header");
		}
		if (index==2)
			th.classList.add("team-scoring-group-end");
		if (index==4)
		{
			th.appendChild(document.createTextNode(de ? "Datums-" : "Datum-"));
			th.appendChild(document.createElement("br"));
			th.appendChild(document.createTextNode(de ? "score" : "score"));
		}
		else if (index==5 || index==6)
		{
			th.appendChild(document.createTextNode("Butler"));
			th.appendChild(document.createElement("br"));
			th.appendChild(document.createTextNode(index==5 ? "NS" : (de ? "OW" : "EW")));
		}
		else
			th.textContent = group[0];
		th.className = "team-scoring-header team-scoring-group";
		if (index<4 || index==4 || index==5) th.classList.add("team-scoring-group-end");
		groupRow.appendChild(th);
	});
	var boardHeader = document.createElement("th");
	boardHeader.rowSpan = 2;
	boardHeader.textContent = "Board";
	boardHeader.className = "team-scoring-header team-scoring-board-header";
	groupRow.insertBefore(boardHeader, groupRow.firstChild);
	var labels = head.insertRow(-1);
	[de ? "Kontrakt" : "Contract",de ? "von" : "By",de ? "Ausspiel" : "Lead",de ? "Stiche" : "Tricks","NS","OW"].concat(
		[de ? "Kontrakt" : "Contract",de ? "von" : "By",de ? "Ausspiel" : "Lead",de ? "Stiche" : "Tricks","NS","OW"],
		["NS","OW"]).forEach(function(label, index)
	{
		var th = document.createElement("th");
		th.textContent = label;
		th.className = "team-scoring-header team-scoring-subheader";
		if (index==5 || index==11 || index==12 || index==14 || index==15 || index==16) th.classList.add("team-scoring-group-end");
		if (index==4 || index==10 || index==13 || index==16) th.classList.add("team-scoring-dashed");
		labels.appendChild(th);
	});
	var body = table.createTBody();
	getTeamBoardResults(event, team).forEach(function(group)
	{
		group.boards.forEach(function(board, index)
		{
			var row = body.insertRow(-1);
			row.className = "team-board-row" + (index%2 ? " results_tr_grey" : "");
			function tableResult(line)
			{
				if (!line) return ["","","","","",""];
				var trickDifference = "";
				if (validContract(line.contract) && line.tricks!=="")
				{
					trickDifference = Number(line.tricks) - (6 + Number(line.contract.charAt(0)));
					if (trickDifference==0) trickDifference = "=";
					else if (trickDifference>0) trickDifference = "+" + trickDifference;
				}
				return [line.contract,line.played_by,line.lead,trickDifference,
					Number(line.score)>=0 ? line.score : "",Number(line.score)<0 ? -Number(line.score) : ""];
			}
			[board.board].concat(tableResult(board.ns),tableResult(board.ew),
				[board.difference,board.imps>0 ? board.imps : "",board.imps<0 ? -board.imps : "",
					board.datum,board.butlerNS,board.butlerEW]).forEach(function(value, column)
			{
				var cell = row.insertCell(-1);
				cell.textContent = value==null ? "" : value;
				if ((column==1 || column==7) && value)
					cell.replaceChildren(DOMPurify.sanitize(substituteSuitSymbol(value), {RETURN_DOM_FRAGMENT: true}));
				if ((column==3 || column==9) && value)
				{
					cell.replaceChildren(DOMPurify.sanitize(substituteSuitSymbol(" " + value.charAt(1)), {RETURN_DOM_FRAGMENT: true}));
					cell.appendChild(document.createTextNode(value.charAt(0)=="T" ? "10" : value.charAt(0)));
				}
				cell.style.textAlign = column==0 || (column>=4 && column<=6) ||
					(column>=10 && column<=18) ? "right" : "center";
			});
			row.cells[0].className = "myLink";
			row.cells[0].onclick = function()
			{
				log("operation=selectBoardFromScorecard");
				setLastBoardIndex(getTindexByName(g_hands.boards, String(board.board)));
				showComparison();
			};
		});
		var summary = body.insertRow(-1);
		var cell = summary.insertCell(-1);
		cell.colSpan = 19;
		summary.className = "team-match-summary";
		cell.style.fontWeight = "bold";
		var own = 0, other = 0;
		group.boards.forEach(function(board) { if (board.imps>0) own += board.imps; else if (board.imps<0) other -= board.imps; });
		if (group.match)
		{
			own = group.match.home_team==team ? group.match.home_imps : group.match.visiting_imps;
			other = group.match.home_team==team ? group.match.visiting_imps : group.match.home_imps;
		}
		cell.textContent = (de ? "Kampfergebnis: " : "Match result: ") + "Team " + team + " : ";
		var opponentLink = document.createElement("span");
		opponentLink.textContent = "Team " + group.opponent;
		opponentLink.className = "myLink";
		opponentLink.style.fontWeight = "bold";
		var opponent = event.participants.pair.find(function(pair) { return pair.pair_number==group.opponent; });
		if (opponent)
		{
			opponentLink.title = (opponent.player || []).map(function(player) { return player.player_name; }).join("\n");
		}
		opponentLink.onclick = function()
		{
			changeCurrentPair(group.opponent, 1);
			setDefaultContracts();
			setupScorecard();
		};
		cell.appendChild(opponentLink);
		cell.appendChild(document.createTextNode(" — " + own + ":" + other + " IMPs"));
	});
}

export function setupScorecard(keepScrollSetting)
{
	g_sessionMode = "scorecard";
	setButtonColor();

	hideAllPopups();
	hide("scoreandtraveller");
	$("#abuttons").show();

	setCurrentTraveller();

	if (keepScrollSetting===undefined) window.scroll(0,0);

	var j,n;
	var sessInfo = getSessionInfo();

		// Make sure pair number is valid, so that something is displayed even if none was supplied.
	if (g_hands.pair_number=="")
	{
		g_hands.pair_number = g_travellers.event.participants.pair[0].pair_number;

		if (g_travellers.event.participants.pair[0].direction=="N")
			g_hands.direction = 1;
		else
			g_hands.direction = 2;

		changeCurrentPair(g_hands.pair_number,g_hands.direction);
		setDefaultContracts();
	}

	document.getElementById("teamScoring").style.display = g_eventType=="Teams" ? "" : "none";
	document.getElementById("scoring").parentElement.style.display = g_eventType=="Teams" ? "none" : "";
	document.getElementById("scoring_summary").parentElement.style.display = g_eventType=="Teams" ? "none" : "";
	document.getElementById("pairHcp").hidden = g_eventType=="Teams" || isIndividual();
	document.getElementById("scores").style.maxWidth = g_eventType=="Teams" ? "calc(100vw - 4rem)" : "";
	document.getElementById("scores").style.overflowX = g_eventType=="Teams" ? "auto" : "";
	if (g_eventType=="Teams")
	{
		setupTeamScorecard();
		$("#player_direction").hide();
		$("#scores").show();
		hideRanking();
		$("#comparison").hide();
		$("#checkListDiv").hide();
		return;
	}

	var info = getPlayerInfo(g_hands.pair_number,g_hands.direction);
	var table = document.getElementById("scoring");
	var rows = table.rows;
	var stable = document.getElementById("scoring_summary");
	var srows = stable.rows;
	var winners = 2;
	var dirStr = "NS Pair ";
	var optNE = document.getElementById("pdiroptNE").checked;
	var optNW = document.getElementById("pdiroptNW").checked;
	var optSE = document.getElementById("pdiroptSE").checked;

	if (g_hands.direction==2) dirStr = "EW Pair ";

	switch(language)
	{
		case "de":
			document.getElementById("first_player_name").innerHTML = "<span style=\"font-weight:600;\">" + "Wähle Sitzposition für " + info.player1 + ":" + "</span>";
			break;
		default:
			document.getElementById("first_player_name").innerHTML = "<span style=\"font-weight:600;\">" + "Set direction for " + info.player1 + ":" + "</span>";
	}


	if (sessInfo.singleWinner)
	{
		winners = 1;
		switch(language)
		{
			case "de":
				dirStr = "Paar ";
				break;
			default:
				dirStr = "Pair ";
		}
		$("#player_direction").show();

		var startDirection = checkInitialDirection(g_hands.pair_number);

		if (startDirection==null)
		{
			$("#optNEdiv").show();
			$("#optNWdiv").show();
			$("#optSEdiv").show();
		}
		else if (startDirection=="N")
		{
			$("#optNEdiv").show();
			$("#optNWdiv").show();
			$("#optSEdiv").hide();

			if ((!optNE)&&(!optNW))
			{
				document.getElementById("pdiroptNE").checked = true;
				optNE = true;
			}
		}
		else	// Must be "E"
		{
			$("#optNEdiv").show();
			$("#optSEdiv").show();
			$("#optNWdiv").hide();

			if ((!optNE)&&(!optSE))
			{
				document.getElementById("pdiroptNE").checked = true;
				optNE = true;
			}
		}
	}
	else
	{
		$("#player_direction").hide();
	}
	if (isIndividual()) $("#player_direction").hide();

	while (srows.length>1) stable.deleteRow(-1);

	document.getElementById("scoring8").textContent = g_scoring=="IMP"
		? "IMPs" : (language=="de" ? "Prozent" : "Percentage");

	var boards = g_travellers.event.board;
	if (!isIndividual()) showPairHighCardPoints(boards,g_hands.boards,info);

	document.getElementById("scPlayerNames2").textContent = isIndividual() ?
		info.player1 + " - " + (language=="de" ? "Spieler " : "Player ") + g_hands.pair_number :
		info.player1 + " & " + info.player2 + " - " + dirStr + g_hands.pair_number;

	var etfRange = 0;

		// Calculate range for ETF tricks (to determine bar chart range).
	for (j=0;j<boards.length;j++)
	{
		var board = boards[j];
		var tlines = board.traveller_line;

		var i,prole,found,tdirection,declarer_pair,first;

		var opp_pair;

		for (i=0;i<tlines.length;i++)
		{
			var tline = tlines[i];

			if (info.pair_found)
			{
				prole = getPlayerAndRole(info,tline);
				found = prole.found;

				if (validContract(tline.contract))
				{
					if (played(tline))	// Otherwise board was not actually played
					{
						var overtricks = (tline.tricks - (6 + (Number(tline.contract.charAt(0)))));
						if (Math.abs(overtricks)>etfRange) etfRange = Math.abs(overtricks);
					}
				}
			}
		}
	}

	if (etfRange<4) etfRange = 4;	// Make this the minimum range for graph. Usually, overtricks and undertricks will not be higher than this.

	setupScorecard2(table,stable,boards,info,sessInfo,etfRange,false);

	var optRoles = (document.getElementById("sortMode").selectedIndex==0);

	if (!optRoles) setupScorecard2(table,stable,boards,info,sessInfo,etfRange,true);	// Display table sorted by board number

	$("#scores").show();
	hideRanking();
	$("#comparison").hide();
	$("#checkListDiv").hide();
}

export function calculateCrossImps()
{
	var boards = g_travellers.event.board;
	var i;

	var pairs = g_travellers.event.participants.pair;

	for (i=0;i<pairs.length;i++)
		pairs[i].crossImpsBoardsPlayed = 0;

	for (i=0;i<boards.length;i++)
	{
		var tlines = boards[i].traveller_line;
		var j,k;

		for (j=0;j<tlines.length;j++)
		{
			var includeBoard = true;

			includeBoard = isValidCrossImps(tlines[j]);

			if (played(tlines[j]))	// Otherwise this pair didn't play this board.
			{
				var totalNS = 0;
				var totalEW = 0;
				var nplayed = 0;

				if (scoreContainsAdjustment(tlines[j]))
				{
					nplayed++;

					totalNS = convertAdjustmentToCrossImps(tlines[j],1);
					totalEW = convertAdjustmentToCrossImps(tlines[j],2);
				}
				else
				{
					var score1 = tlines[j].score;

					for (k=0;k<tlines.length;k++)
					{
						if (k!=j)
						{
							if (played(tlines[k]))	// otherwise other pair didn't play board
							{
								if (!scoreContainsAdjustment(tlines[k]))
								{
									nplayed++;

									if (includeBoard)
									{
										var score2 = tlines[k].score;
										totalNS = totalNS + convertScoreToImps(score1,score2);
										totalEW = totalEW + convertScoreToImps(score2,score1);
									}
								}
							}
						}
					}
				}

				if (nplayed>0)
				{
					var infoNS = getPlayerInfo(tlines[j].ns_pair_number,1);
					var infoEW = getPlayerInfo(tlines[j].ew_pair_number,2);
					var nsIndex = infoNS.pair_index;
					var ewIndex = infoEW.pair_index;

					if (includeBoard)
					{
						tlines[j].crossImpsNS = (totalNS/nplayed).toFixed(2);
						tlines[j].crossImpsEW = (totalEW/nplayed).toFixed(2);
					}
					else
					{
						tlines[j].crossImpsNS = "";
						tlines[j].crossImpsEW = "";
					}

					if ((typeof g_travellers.event.participants.pair[nsIndex].boardsPlayed)=="undefined")
					{
						g_travellers.event.participants.pair[nsIndex].boardsPlayed = 0;
						g_travellers.event.participants.pair[nsIndex].totalCrossImps = 0;
						g_travellers.event.participants.pair[nsIndex].boardsSeen = {};
					}

					if ((typeof g_travellers.event.participants.pair[ewIndex].boardsPlayed)=="undefined")
					{
						g_travellers.event.participants.pair[ewIndex].boardsPlayed = 0;
						g_travellers.event.participants.pair[ewIndex].totalCrossImps = 0;
						g_travellers.event.participants.pair[ewIndex].boardsSeen = {};
					}

					var nsObj = g_travellers.event.participants.pair[nsIndex];
					var ewObj = g_travellers.event.participants.pair[ewIndex];

					var nsBoardKey = i + ":" + nsObj.pair_number;
					var ewBoardKey = i + ":" + ewObj.pair_number;
					if (!nsObj.boardsSeen[nsBoardKey])
					{
						nsObj.boardsSeen[nsBoardKey] = true;
						nsObj.boardsPlayed++;
					}
					if (!ewObj.boardsSeen[ewBoardKey])
					{
						ewObj.boardsSeen[ewBoardKey] = true;
						ewObj.boardsPlayed++;
					}

					if (includeBoard)
					{
						if (!nsObj.crossImpsBoardsSeen)
							nsObj.crossImpsBoardsSeen = {};
						if (!ewObj.crossImpsBoardsSeen)
							ewObj.crossImpsBoardsSeen = {};
						var addCrossImps = !nsObj.crossImpsBoardsSeen[nsBoardKey] &&
							!ewObj.crossImpsBoardsSeen[ewBoardKey];
						if (!nsObj.crossImpsBoardsSeen[nsBoardKey])
						{
							nsObj.crossImpsBoardsSeen[nsBoardKey] = true;
							nsObj.crossImpsBoardsPlayed++;
						}
						if (!ewObj.crossImpsBoardsSeen[ewBoardKey])
						{
							ewObj.crossImpsBoardsSeen[ewBoardKey] = true;
							ewObj.crossImpsBoardsPlayed++;
						}

						if (addCrossImps)
						{
							nsObj.totalCrossImps += Number((totalNS/nplayed).toFixed(2));
							ewObj.totalCrossImps += Number((totalEW/nplayed).toFixed(2));
						}
					}
				}
				else
				{
					tlines[j].crossImpsNS = "";
					tlines[j].crossImpsEW = "";
				}
			}
		}
	}

	var pairs = g_travellers.event.participants.pair;

	for (i=0;i<pairs.length;i++)
	{
		pairs[i].crossImpsPerBoard = Number(pairs[i].totalCrossImps)/pairs[i].crossImpsBoardsPlayed;
	}
}

export function calculateMaxImps()
{
	if ((typeof g_travellers)!="undefined")
	{
		var travellers = g_travellers.event.board;
		var maxImps = -32767;
		var i,j;

		for (i=0;i<g_travellers.event.board.length;i++)
		{
			var board = g_travellers.event.board[i];

			for (j=0;j<board.traveller_line.length;j++)
			{
				var tline = board.traveller_line[j];
				var nspts = Number(tline.ns_match_points);
				var ewpts = Number(tline.ew_match_points);

				if ((nspts<0)||(ewpts<0)) g_scoring = "IMP";

				if (g_eventType!="Teams")
				{
					if (nspts>maxImps) maxImps = nspts;
					if (ewpts>maxImps) maxImps = ewpts;
				}
				else if (Math.abs(tline.crossImpsNS)>maxImps)
				{
					maxImps = Math.abs(tline.crossImpsNS);
				}
				else if (Math.abs(tline.crossImpsEW)>maxImps)
				{
					maxImps = Math.abs(tline.crossImpsEW);
				}
			}
		}

		g_maxImps = maxImps;
	}
}

if (typeof window !== "undefined") {
	Object.assign(window, {
		comparePositions,
		getPairObject,
		checkForUniquePairNumbers,
		getSessionInfo,
		addRankPositions,
		sortRanking,
		getRankingInfo,
		getPlayerInfo,
		checkInitialDirection,
		getTlineForPair,
		showRanking,
		hideRanking,
		changeCurrentPair,
		setClickFunctionForNames,
		setupRankingTable,
		ddComparisonAll,
		checkHigherScoringPairs,
		getPlayerAndRole,
		setupRanking,
		makeScoreClickFunction,
		setupScorecard2,
		setupScorecard,
		calculateCrossImps,
		calculateMaxImps,
	});
}
