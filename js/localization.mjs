/* UI localization */
import { showBoardStatistics } from "./board-statistics.mjs";
import { isIndividual } from './participants.mjs';
import { getPlayerInfo, showPairHighCardPoints } from './ranking.mjs';

function forkSourcesText(l) {
	return l === "de" ? "GitHub-Quellen dieses Forks" : "GitHub source of this fork";
}

export function creditsForLanguage(l) {
	return "<span style=\"font-size:12px;\"><a href=\"https://mirgo2.co.uk/bridgesolver\" target=\"_blank\">Bridge Solver Online (Original)</a>:<br><span style=\"font-weight:bold\">John Goacher</span></span><br><br><span style=\"font-size:12px;\"><a id=\"forkSourcesLink\" href=\"https://github.com/krtschil/BSOL\" target=\"_blank\">" + forkSourcesText(l) + "</a>:<br><span style=\"font-weight:bold\">Klaus Krtschil</span></span><br><br><span style=\"font-size:12px;\">Double Dummy Solver Module:<br><span style=\"font-weight:bold\">Bo Haglund</span></span>";
}

export function changeLanguage(l) {
	if (typeof g_credits !== "undefined" && g_credits) {
		g_credits = creditsForLanguage(l);
		const forkSourcesLink = document.getElementById("forkSourcesLink");
		if (forkSourcesLink)
			forkSourcesLink.textContent = forkSourcesText(l);
	}
	switch(l)
	{
		case "de":
			document.getElementById("loadFile1").value = "Datei auswählen";
			document.getElementById("blankInput").textContent = "Manuelle Eingabe";
			document.getElementById("showGeneralHelp").textContent = "Hilfe";
			document.getElementById("aranking").textContent = "Ergebnis";
			document.getElementById("flegend").innerHTML = "<b>Analysiere Bridgehände (PBN/LIN/DLM): Datei/manuell eingeben/Paste/Drop</b>";
			document.getElementById("gotoBoard").textContent = "Gehe zu";
			document.getElementById("saveBoards").textContent = "Speichern";
			document.getElementById("editHand").textContent = "Bearbeiten";
			document.getElementById("play").textContent = "Spielen";
			document.getElementById("options").textContent = "Optionen";
			document.getElementById("help").textContent = "Hilfe";
			document.getElementById("computeMakeable").textContent = "Analyse";
			document.getElementById("tools").textContent = "Mehr..";


			document.getElementById("optionsClose").textContent = "Schließen";
			document.getElementById("toolsSubMenuClose").innerHTML = "<span class=\"font-bold\">Schließen</span>";
			document.getElementById("optionsSave").textContent = "Als Standard speichern";
			document.getElementById("clearHand").textContent = "Leeren";
			document.getElementById("deleteBoard").textContent = "Löschen";
			document.getElementById("newBoard").textContent = "Neu...";

			document.getElementById("toolsChoose").textContent = "Wähle aus:";
			document.getElementById("analyseAllBoards").textContent = "Alle Boards analysieren";
			document.getElementById("showPlayerAcc").textContent = "Matrix zur Spielgenauigkeit";
			document.getElementById("showSettings").textContent = "Einstellungen...";
			document.getElementById("showReleaseHistory").textContent = "Versionshinweise...";
			document.getElementById("toolsSubMenuClose").textContent = "Schließen";

			document.getElementById("nslab1").textContent = "Zahlen und Farben";
			document.getElementById("nslab2").textContent = "Nur Farben";
			document.getElementById("nslab3").textContent = "Weder Farben noch Zahlen";
			document.getElementById("ewlab1").textContent = "Zahlen und Farben";
			document.getElementById("ewlab2").textContent = "Nur Farben";
			document.getElementById("ewlab3").textContent = "Weder Farben noch Zahlen";

			document.getElementById("mklab1").textContent = "Zeige machbare Kontrakte";
			document.getElementById("mklab2").textContent = "Zeige Stichzahl";
			document.getElementById("shorts").textContent = "Kürzel für die Figuren:";
			document.getElementById("table_makeable").textContent = "Tabelle der machbaren Kontrakte:";
			document.getElementById("nsshow_playable").textContent = "N/S: Anzeige für spielbare Karten:";
			document.getElementById("ewshow_playable").textContent = "O/W: Anzeige für spielbare Karten:";
			document.getElementById("showGeneralHelp").style.display = "";

			document.getElementById("mkautolab1").textContent = "Alle Boards automatisch analysieren";
			document.getElementById("settingsHide").textContent = "Schließen";
			document.getElementById("showSettingsHelp").textContent = "Hilfe";
			document.getElementById("settingsT").textContent = "URL verwenden:";
			document.getElementById("bsession").textContent = "Ergebnisanalyse";

			document.getElementById("aboard").textContent = "Nochmal spielen";
			document.getElementById("aacc").textContent = "Genauigkeit";
			document.getElementById("agotoboard").textContent = "Gehe zu..";
			document.getElementById("ahelp").textContent = "Hilfe";
			document.getElementById("acheck").textContent = "Überprüfen";
			document.getElementById("atraveller").textContent = "Board";

			document.getElementById("scoring1").textContent = "Bd";
			document.getElementById("scoring2").textContent = "Vs";
			document.getElementById("scoring3").textContent = "Kontr";
			document.getElementById("scoring4").textContent = "von";
			document.getElementById("scoring5").textContent = "Aussp";
			document.getElementById("scoring6").textContent = "Stiche";
			document.getElementById("scoring7").textContent = "DD Stiche (ETF)";
			document.getElementById("scoring8").textContent = "Prozent";
			document.getElementById("scoring10").textContent = "Anschrift";
			document.getElementById("scoring11").textContent = "OW";
			document.getElementById("scoring13").textContent = "OW";
			document.getElementById("showBoardStatistics").textContent = "Boardstatistik";
			document.getElementById("boardStatisticsTitle").textContent = "Boardstatistik";

			document.getElementById("travellerTable1").textContent = "Paare";
			document.getElementById("travellerTable2").textContent = "Kontrakt";
			document.getElementById("travellerTable3").textContent = "Zu erfüllen";
			document.getElementById("travellerTable4").textContent = "Double Dummy";
			document.getElementById("travellerTable5").textContent = "Anschrift";
			document.getElementById("travellerTable19").textContent = "MP";
			document.getElementById("travellerTable6").textContent = "Prozent";

			document.getElementById("travellerTable7").textContent = "NS";
			document.getElementById("travellerTable8").textContent = "OW";
			document.getElementById("travellerTable9").textContent = "Kontr";
			document.getElementById("travellerTable10").textContent = "von";
			document.getElementById("travellerTable11").textContent = "Aussp";
			document.getElementById("travellerTable12").textContent = "Stiche";
			document.getElementById("travellerTable13").textContent = "Über";
			document.getElementById("travellerTable14").textContent = "Ziel";
			document.getElementById("travellerTable15").textContent = "Erfüllt";
			document.getElementById("travellerTable16").textContent = "(NS)";
			document.getElementById("travellerTable20").textContent = "NS";
			document.getElementById("travellerTable21").textContent = "OW";
			document.getElementById("travellerTable17").textContent = "NS";
			document.getElementById("travellerTable18").textContent = "OW";

			document.getElementById("contractTable1").textContent = "Kontrakt";
			document.getElementById("contractTable2").textContent = "Alleinspieler";
			document.getElementById("contractTable3").textContent = "Frequenz";
			document.getElementById("contractTable4").textContent = "Durchschnitt %";

			document.getElementById("ranking1").textContent = "Pos";
			document.getElementById("ranking2").textContent = "Paar-Nr";
			document.getElementById("ranking3").textContent = "N/S Spielernamen";
			document.getElementById("rankingDD").textContent = "Dbl Dummy";
			document.getElementById("rankcheck1").textContent = "Tabelle nach Paarnummer sortieren";

			document.getElementById("scoring_summary1").textContent = "Zusammenfassung";

			document.getElementById("ascorecard").textContent = typeof g_eventType!="undefined" && g_eventType=="Teams" ?
				"Einzelergebnisse" : isIndividual() ? "Spieleranalyse" : "Paaranalyse";

			document.getElementById("video-i").textContent = "Erklärvideo";
			document.getElementById("clipboard").textContent = "Boards aus Zwischenablage";
			document.getElementById("optionsSaveFeedback").textContent = "Auswahl gespeichert";
			//document.getElementById("scPlayerNames").innerHTML = "<div style='float:left;'><select id='sortMode' name='sortMode' style='background-color:yellow;'><option value=0>Nach Rolle sortieren</option><option value=1>Nach Board sortieren</option></select></div><div style='float:left;vertical-align:middle;margin-left:10px;'><span id='scPlayerNames2' style='color:white;'></span></div>";

			break;
		default:
			document.getElementById("loadFile1").value = "Open file";
			document.getElementById("blankInput").textContent = "Enter hand";
			document.getElementById("showGeneralHelp").textContent = "General help";
			document.getElementById("aranking").textContent = "Result";
			document.getElementById("flegend").innerHTML = "<b>Analyse Bridge hands (PBN/LIN/DLM): file/manual entry/paste/drop file</b>";
			document.getElementById("gotoBoard").textContent = "Go To";
			document.getElementById("saveBoards").textContent = "Save...";
			document.getElementById("editHand").textContent = "Edit";
			document.getElementById("play").textContent = "Play";
			document.getElementById("options").textContent = "Options";
			document.getElementById("help").textContent = "Help";
			document.getElementById("computeMakeable").textContent = "Analyse";
			document.getElementById("tools").textContent = "More..";

			document.getElementById("optionsClose").textContent = "Close";
			document.getElementById("toolsSubMenuClose").innerHTML = "<span  class=\"font-bold\">Close</span>";
			document.getElementById("optionsSave").textContent = "Save As Default";
			document.getElementById("clearHand").textContent = "Clear";
			document.getElementById("deleteBoard").textContent = "Delete";
			document.getElementById("newBoard").textContent = "New...";

			document.getElementById("toolsChoose").textContent = "Select a Function:";
			document.getElementById("analyseAllBoards").textContent = "Analyse All Boards";
			document.getElementById("showPlayerAcc").textContent = "Show Player Accuracy Matrix";
			document.getElementById("showSettings").textContent = "Settings...";
			document.getElementById("showReleaseHistory").textContent = "Release Notes...	";
			document.getElementById("toolsSubMenuClose").textContent = "Close";

			document.getElementById("nslab1").textContent = "Subscripts and Colours";
			document.getElementById("nslab2").textContent = "Colours Only";
			document.getElementById("nslab3").textContent = "No Subscripts or Colours";
			document.getElementById("ewlab1").textContent = "Subscripts and Colours";
			document.getElementById("ewlab2").textContent = "Colours Only";
			document.getElementById("ewlab3").textContent = "No Subscripts or Colours";

			document.getElementById("mklab1").textContent = "Show makeable contracts";
			document.getElementById("mklab2").textContent = "Show number of tricks";
			document.getElementById("shorts").textContent = "Honour Card Display:";
			document.getElementById("table_makeable").textContent = "Makeable Contracts Table:";
			document.getElementById("nsshow_playable").textContent = "N/S Playable Card Display:";
			document.getElementById("ewshow_playable").textContent = "E/W Playable Card Display:";

			document.getElementById("mkautolab1").textContent = "Auto-Analyse Entire Board Set";
			document.getElementById("settingsHide").textContent = "Close";
			document.getElementById("showSettingsHelp").textContent = "Help";
			document.getElementById("settingsT").textContent = "Settings:";
			document.getElementById("bsession").textContent = "Results Analysis";

			document.getElementById("aboard").textContent = "Play It Again";
			document.getElementById("aacc").textContent = "Accuracy";
			document.getElementById("agotoboard").textContent = "Go To..";
			document.getElementById("ahelp").textContent = "Help";
			document.getElementById("acheck").textContent = "Check";
			document.getElementById("atraveller").textContent = "Board";

			document.getElementById("scoring1").textContent = "Bd";
			document.getElementById("scoring2").textContent = "Vs";
			document.getElementById("scoring3").textContent = "Bid";
			document.getElementById("scoring4").textContent = "by";
			document.getElementById("scoring5").textContent = "Ld";
			document.getElementById("scoring6").textContent = "Tricks";
			document.getElementById("scoring7").textContent = "DD Tricks (ETF)";
			document.getElementById("scoring8").textContent = "Percentage";
			document.getElementById("scoring10").textContent = "Score";
			document.getElementById("scoring11").textContent = "EW";
			document.getElementById("scoring13").textContent = "EW";
			document.getElementById("showBoardStatistics").textContent = "Board statistics";
			document.getElementById("boardStatisticsTitle").textContent = "Board statistics";

			document.getElementById("travellerTable1").textContent = "Pairs";
			document.getElementById("travellerTable2").textContent = "Contract";
			document.getElementById("travellerTable3").textContent = "Making";
			document.getElementById("travellerTable4").textContent = "Double Dummy";
			document.getElementById("travellerTable5").textContent = "Score";
			document.getElementById("travellerTable19").textContent = "MP";
			document.getElementById("travellerTable6").textContent = "Percentage";
			document.getElementById("travellerTable7").textContent = "NS";
			document.getElementById("travellerTable8").textContent = "EW";
			document.getElementById("travellerTable9").textContent = "Bid";
			document.getElementById("travellerTable10").textContent = "by";
			document.getElementById("travellerTable11").textContent = "Lead";
			document.getElementById("travellerTable12").textContent = "Tricks";
			document.getElementById("travellerTable13").textContent = "Over";
			document.getElementById("travellerTable14").textContent = "Target";
			document.getElementById("travellerTable15").textContent = "Made";
			document.getElementById("travellerTable16").textContent = "(NS)";
			document.getElementById("travellerTable20").textContent = "NS";
			document.getElementById("travellerTable21").textContent = "EW";
			document.getElementById("travellerTable17").textContent = "NS";
			document.getElementById("travellerTable18").textContent = "EW";

			document.getElementById("contractTable1").textContent = "Contract";
			document.getElementById("contractTable2").textContent = "Declarer";
			document.getElementById("contractTable3").textContent = "Frequency";
			document.getElementById("contractTable4").textContent = "Average %";

			document.getElementById("ranking1").textContent = "Pos";
			document.getElementById("ranking2").textContent = "Pair no";
			document.getElementById("ranking3").textContent = "N/S Playernames";
			document.getElementById("rankingDD").textContent = "Dbl Dummy";
			document.getElementById("rankcheck1").textContent = "Sort table by pair number";

			document.getElementById("scoring_summary1").textContent = "Summary";

			document.getElementById("ascorecard").textContent = typeof g_eventType!="undefined" && g_eventType=="Teams" ? "Individual results" : "Individual analysis";

			document.getElementById("video-i").textContent = "Video";
			document.getElementById("clipboard").textContent = "Get boards data from clipboard";
			document.getElementById("optionsSaveFeedback").textContent = "Selection saved";
			//document.getElementById("scPlayerNames").innerHTML = "<div style='float:left;'><select id='sortMode' name='sortMode' style='background-color:yellow;'><option value=0>Sort By Role</option><option value=1>Sort by Board</option></select></div><div style='float:left;vertical-align:middle;margin-left:10px;'><span id='scPlayerNames2' style='color:white;'></span></div>";

	}
	if (typeof g_scoring!="undefined" && g_scoring=="IMP")
	{
		document.getElementById("scoring8").textContent = "IMPs";
		document.getElementById("travellerTable6").textContent =
			typeof g_eventType!="undefined" && g_eventType=="Teams" ? "Cross Imps" : "IMPs";
	}
	document.getElementById("closeBoardStatistics").textContent = l=="de" ? "Schließen" : "Close";
	if (document.getElementById("boardStatistics").hidden===false)
		showBoardStatistics(l);
	if (document.getElementById("pairHcp").hidden===false)
		showPairHighCardPoints(g_travellers.event.board,g_hands.boards,
			getPlayerInfo(g_hands.pair_number,g_hands.direction),l);
}


// Window-bridge: expose this function as a global so legacy classic
// scripts (bootstrap.js) can keep calling it unchanged. Remove this
// once every caller has been migrated to `import`.
if (typeof window !== "undefined")
{
	Object.assign(window, { changeLanguage });
}
