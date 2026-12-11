import { isNationalChampionshipBowl } from "./postseasonMeta.js";

// Named NCAA Next pairings from Antdroid's strmdata RVLY/Names workbook.
// https://github.com/antdroidx/NCAA-Football-PS2-Modding-Resources/blob/e738ef2517b6ab83c396539ef83e0a64648a15f2/NCAA_Rivalries.xlsx
// The fixture dynasty DBs do not carry RVLY. Match school names from the save
// rather than workbook IDs, which can be reassigned in custom leagues.
const pairings = [
  ["Air Force", "Army", "Battle for the Commander-in-Chief's Trophy"],
  ["Air Force", "Colorado State", "Battle for the Ram-Falcon Trophy"],
  ["Air Force", "Navy", "Battle for the Commander-in-Chief's Trophy"],
  ["Akron", "Kent State", "Battle for the Wagon Wheel"],
  ["Alabama", "Auburn", "Iron Bowl"],
  ["Alabama", "Tennessee", "Third Saturday in October"],
  ["Alabama A&M", "Alabama State", "Magic City Classic"],
  ["Alcorn State", "Jackson State", "Capital City Classic"],
  ["Appalachian State", "Western Carolina", "Battle for the Old Mountain Jug"],
  ["Arizona", "Arizona State", "The Big Game"],
  ["Arkansas", "LSU", "Battle for the Golden Boot"],
  ["Army", "Navy", "Army-Navy Game"],
  ["Auburn", "Georgia", "Deep South's Oldest Rivalry"],
  ["BYU", "Utah", "Holy War"],
  ["BYU", "Utah State", "Battle for the Beehive Boot"],
  ["BYU", "Weber State", "Battle for the Beehive Boot"],
  ["Bethune-Cookman", "Florida A&M", "Florida Classic"],
  ["Boston College", "Notre Dame", "Battle for the Ireland Trophy"],
  ["Bowling Green", "Kent State", "Battle for the Anniversary Award"],
  ["Bowling Green", "Toledo", "Battle of I-75"],
  ["Brown", "Rhode Island", "Battle for the Governor's Cup"],
  ["Cal", "Stanford", "Big Game"],
  ["Cincinnati", "Louisville", "Battle for the Keg of Nails"],
  ["Cincinnati", "Miami University", "Battle for the Victory Bell"],
  ["Cincinnati", "Pittsburgh", "River City Rivalry"],
  ["Clemson", "NC State", "Textile Bowl"],
  ["Clemson", "South Carolina", "Battle of the Palmetto State"],
  ["Colorado", "Colorado State", "Rocky Mountain Showdown"],
  ["Colorado State", "Wyoming", "Border Showdown"],
  ["Cornell", "Penn", "Battle for the Trustees' Cup"],
  ["Duke", "North Carolina", "Battle for the Victory Bell"],
  ["FIU", "Florida Atlantic", "The Don Shula Trophy"],
  ["Florida", "Florida State", "Battle for the Governor's Cup"],
  ["Florida", "Georgia", "World's Largest Outdoor Cocktail Party"],
  ["Florida", "Miami", "Battle for the Seminole War Canoe"],
  ["Florida A&M", "S Carolina State", "Orange Blossom / Palmetto Classic"],
  ["Florida State", "Virginia", "Battle for the Jefferson-Eppes Trophy"],
  ["Furman", "The Citadel", "Battle for the Silver Shako"],
  ["Georgia", "Georgia Tech", "Clean Old-Fashioned Hate"],
  ["Grambling State", "Prairie View A&M", "State Fair Classic"],
  ["Grambling State", "Southern", "Bayou Classic"],
  ["Hampton", "Norfolk State", "Battle of the Bay Classic"],
  ["Harvard", "Yale", "The Game"],
  ["Houston", "Rice", "Battle for the Administaff Bayou Bucket"],
  ["Idaho", "Montana", "Battle for the Little Brown Stein"],
  ["Illinois", "Northwestern", "Battle for the Sweet Sioux Tomahawk"],
  ["Illinois", "Ohio State", "Battle for Illibuck"],
  ["Illinois", "Purdue", "Battle for the Purdue Cannon"],
  ["Indiana", "Michigan State", "Battle for the Old Brass Spittoon"],
  ["Indiana", "Purdue", "Battle for the Old Oaken Bucket"],
  ["Iowa", "Iowa State", "Battle for the Cy-Hawk Trophy"],
  ["Iowa", "Minnesota", "Battle for the Floyd of Rosedale"],
  ["Iowa State", "Missouri", "Battle for the Telephone Trophy"],
  ["Kansas", "Kansas State", "Battle for the Governor's Cup"],
  ["Kansas", "Missouri", "Border Showdown"],
  ["Kent State", "Youngstown State", "Schwebel Challenge Series"],
  ["Kentucky", "Louisville", "Battle for the Governor's Cup"],
  ["LSU", "Tulane", "Battle for the Tiger Rag"],
  ["Memphis", "Southern Miss", "Black and Blue Bowl"],
  ["Miami University", "Western Michigan", "Battle for the Peace Pipe"],
  ["Michigan", "Michigan State", "Battle for the Paul Bunyan Trophy"],
  ["Michigan", "Minnesota", "Battle for the Little Brown Jug"],
  ["Michigan State", "Notre Dame", "Battle for the Megaphone"],
  ["Michigan State", "Penn State", "Battle for the Land Grant Trophy"],
  ["Minnesota", "Penn State", "Battle for the Governor's Victory Bell"],
  ["Minnesota", "Wisconsin", "Battle for Paul Bunyan's Axe"],
  ["Mississippi State", "Ole Miss", "Egg Bowl"],
  ["Missouri", "Nebraska", "Battle for the Missouri-Nebraska Bell"],
  ["Montana", "Montana State", "Brawl of the Wild"],
  ["Murray State", "Western Kentucky", "Battle for the Red Belt"],
  ["NC A&T State", "S Carolina State", "Carolinas Classic"],
  ["Nevada", "UNLV", "Battle for the Fremont Cannon"],
  ["New Mexico", "New Mexico State", "Battle of I-25"],
  ["New Mexico State", "UTEP", "Battle of I-10"],
  ["Nicholls State", "Northwestern St", "Battle of NSU"],
  ["Nicholls State", "Texas State", "Battle for the Paddle"],
  ["Northwestern St", "Stephen F. Austin", "Battle for Chief Caddo"],
  ["Notre Dame", "Purdue", "Battle for the Shillelagh Trophy"],
  ["Notre Dame", "Stanford", "Battle for the Legends Trophy"],
  ["Notre Dame", "USC", "Battle for the Jeweled Shillelagh"],
  ["Oklahoma", "Oklahoma State", "Bedlam Game"],
  ["Oklahoma", "Texas", "Red River Shootout"],
  ["Oregon", "Oregon State", "Civil War"],
  ["Pittsburgh", "West Virginia", "Backyard Brawl"],
  ["Prairie View A&M", "Texas Southern", "Labor Day Classic"],
  ["Rice", "SMU", "Battle for the Mayor's Cup"],
  ["Rice", "Tulsa", "Battle for the Williams Trophy"],
  ["Richmond", "William and Mary", "South's Oldest Rivalry"],
  ["SMU", "TCU", "Battle for the Iron Skillet"],
  ["Sam Houston St", "Stephen F. Austin", "Battle of Piney Woods"],
  ["Southern Miss", "Tulane", "#N/A"],
  ["Syracuse", "West Virginia", "Battle for the Schwartzwalder Trophy"],
  ["Texas", "Texas A&M", "Lone Star Showdown"],
  ["UCLA", "USC", "Battle for the Victory Bell"],
  ["Utah", "Utah State", "Battle for the Beehive Boot"],
  ["Utah", "Weber State", "Battle for the Beehive Boot"],
  ["Utah State", "Weber State", "Battle for the Beehive Boot"],
  ["Virginia", "Virginia Tech", "Battle for the Commonwealth Cup"],
  ["Virginia Tech", "West Virginia", "Battle for the Black Diamond Trophy"],
  ["Washington", "Washington State", "Apple Cup"],
];

const schoolKey = (name) => String(name ?? "").normalize("NFKD").replace(/\p{M}/gu, "")
  .toLowerCase().replace(/[^a-z0-9]/g, "");
function pairKey(first, second) {
  return [schoolKey(first), schoolKey(second)].sort().join(":");
}

const namedRivalries = new Map(pairings.map(([first, second, name]) => [pairKey(first, second), name]));

export function getSpecialGameLabel(game, names) {
  if (!game) return null;
  const bowl = game.bowlName?.trim();
  if (bowl) return isNationalChampionshipBowl(bowl) ? "National Championship" : bowl;
  const key = pairKey(names.get(String(game.homeTgid)), names.get(String(game.awayTgid)));
  return namedRivalries.get(key) ?? null;
}
