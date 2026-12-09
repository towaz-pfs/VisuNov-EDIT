/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * (Triggering sync for GitHub deployment)
 */

import { ScenarioConfig } from '../types';
import FemaleBossUrl from '../assets/images/anime_female_boss_1781746518604.jpg';
import MaleSubordinateUrl from '../assets/images/anime_male_subordinate_1781746532145.jpg';

import PrincessUrl from '../assets/images/anime_princess_character_1781857495287.jpg';
import KnightUrl from '../assets/images/anime_knight_character_1781857508769.jpg';
import HeroUrl from '../assets/images/anime_hero_character_1781857522707.jpg';
import DemonKingUrl from '../assets/images/anime_demon_king_character_1781857533496.jpg';
import FantasyBgUrl from '../assets/images/anime_fantasy_road_background_1781857544323.jpg';
import MedievalPalaceUrl from '../assets/images/medieval_palace_1782112684164.jpg';

import OlUrl from '../assets/images/anime_yukari_longhair_casual_1782096845522.jpg';
import SagariUrl from '../assets/images/anime_sagari_casual_restored_1782097004534.jpg';
import CafeBgUrl from '../assets/images/anime_cafe_interior_background_1782089353718.jpg';
import DvergUrl from '../assets/images/anime_warrior_dverg_1782089508987.jpg';
import AlUrl from '../assets/images/anime_cat_fairy_al_1782089520532.jpg';
import FantasyTavernCafeUrl from '../assets/images/fantasy_tavern_cafe_1782112654209.jpg';
import RuggedMountainPathUrl from '../assets/images/rugged_mountain_path_1782112671288.jpg';

import MysteriousWomanPortraitUrl from '../assets/images/mysterious_woman_portrait_1782171595337.jpg';
import MysteriousWomanLightUrl from '../assets/images/mysterious_woman_light_white_1782171906086.jpg';
import TavernCafeUpdatedUrl from '../assets/images/fantasy_tavern_cafe_1782171567215.jpg';
import MountainPathUpdatedUrl from '../assets/images/fantasy_mountain_path_1782171580450.jpg';
import OgreUrl from '../assets/images/fantasy_ogre_portrait_1782187122969.jpg';
import WeakOgreUrl from '../assets/images/weak_ogre_monster_1782197619974.jpg';
import FernandaUrl from '../assets/images/fernanda_revealed_warm_1782196252219.jpg';
import DianeUrl from '../assets/images/diane_younger_1782194161290.jpg';
import FantasyPlainsUrl from '../assets/images/fantasy_plains_background_1782199323597.jpg';

import AnimeMageUrl from '../assets/images/anime_mage_bust_up_1782273986131.jpg';
import AnimeMysteriousManUrl from '../assets/images/anime_mysterious_man_bust_up_1782273999879.jpg';
import AnimeLarsModernUrl from '../assets/images/anime_lars_modern.jpg';
import AnimeCityCrowdBgUrl from '../assets/images/anime_city_crowd_bg_1782274016880.jpg';
import AnimeMedievalForestBgUrl from '../assets/images/anime_medieval_forest_bg_1782274030440.jpg';
import AnimeCaveInteriorBgUrl from '../assets/images/anime_cave_interior_bg_1782274043186.jpg';

import AnimeHouseGardenBgUrl from '../assets/images/anime_house_garden_bg_1782275882765.jpg';
import PopAlienKamuUrl from '../assets/images/kimo_alien_kamu_1782367685256.jpg';
import PopAlienMuniUrl from '../assets/images/kimo_alien_muni_1782367700181.jpg';
import PopAliensTogetherUrl from '../assets/images/kimo_aliens_pair_1782367716150.jpg';

import AnimeMineBgUrl from '../assets/images/anime_mine_background_1784271457445.jpg';
import MaruoUrl from '../assets/images/anime_maruo_construction_1784271472923.jpg';
import MaruoAfterUrl from '../assets/images/anime_maruo_after_handsome_1784271485663.jpg';
import AnimeDetectiveShojiUrl from '../assets/images/anime_detective_shoji_1784274378913.jpg';
import AnimeMedievalVillageBgUrl from '../assets/images/anime_medieval_village_bg_1784763737965.jpg';
import AnimeWizardJeanUrl from '../assets/images/anime_wizard_jean_1784763752830.jpg';
import AnimeBoyIssueUrl from '../assets/images/anime_boy_issue_1784763761662.jpg';

import CastleTownEmptyUrl from '../assets/images/castle_town_empty_1782344247711.jpg';
import FantasyGreatswordUrl from '../assets/images/fantasy_greatsword_1782344266255.jpg';
import AnimeHorizonBgUrl from '../assets/images/anime_horizon_background_1782368496132.jpg';
import HumanMaleSilhouetteUrl from '../assets/images/human_male_silhouette_1782368530945.jpg';
import HumanFemaleSilhouetteUrl from '../assets/images/human_female_silhouette_1782368561164.jpg';

import AnimeAkiUrl from '../assets/images/anime_aki_highschool_girl_1782456499877.jpg';
import AnimeAzarashiUrl from '../assets/images/anime_azarashi_otaku_boy_1782456515245.jpg';
import AnimeYokoUrl from '../assets/images/anime_yoko_bob_girl_1782456527259.jpg';
import AnimeDelinquentTrioUrl from '../assets/images/anime_delinquent_trio_1782456543516.jpg';

export const DEFAULT_SCENARIOS: Record<string, ScenarioConfig> = {
  "汎用": {
    id: "汎用",
    themeColor: "slate",
    characters: {
      "男性": {
        key: "男性",
        displayName: "男性",
        avatarUrl: HumanMaleSilhouetteUrl,
        color: "#475569", // slate-600
        position: "left"
      },
      "女性": {
        key: "女性",
        displayName: "女性",
        avatarUrl: HumanFemaleSilhouetteUrl,
        color: "#f43f5e", // rose-500
        position: "right"
      }
    },
    scenes: {
      "標準": AnimeHorizonBgUrl,
      "地平線": AnimeHorizonBgUrl
    }
  },
  "上司と部下": {
    id: "上司と部下",
    themeColor: "amber",
    characters: {
      "上司": {
        key: "上司",
        displayName: "上司",
        avatarUrl: FemaleBossUrl,
        color: "#d97706", // amber-600
        position: "left"
      },
      "部下": {
        key: "部下",
        displayName: "部下",
        avatarUrl: MaleSubordinateUrl,
        color: "#2563eb", // blue-600
        position: "right"
      }
    },
    scenes: {
      "標準": "https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=80",
      "オフィス": "https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=80",
      "給湯室": "https://images.unsplash.com/photo-1588854337236-6889d631faa8?auto=format&fit=crop&w=1200&q=80"
    }
  },
  "ファンタジー": {
    id: "ファンタジー",
    themeColor: "indigo",
    characters: {
      "姫": {
        key: "姫",
        displayName: "姫",
        avatarUrl: PrincessUrl,
        color: "#f472b6", // pink-400
        position: "left"
      },
      "勇者": {
        key: "勇者",
        displayName: "勇者",
        avatarUrl: HeroUrl,
        color: "#ef4444", // red-500
        position: "left"
      },
      "騎士": {
        key: "騎士",
        displayName: "騎士",
        avatarUrl: KnightUrl,
        color: "#94a3b8", // slate-400
        position: "right"
      },
      "魔王": {
        key: "魔王",
        displayName: "魔王",
        avatarUrl: DemonKingUrl,
        color: "#a855f7", // purple-500
        position: "right"
      }
    },
    scenes: {
      "標準": FantasyBgUrl,
      "平原": FantasyBgUrl,
      "王宮": MedievalPalaceUrl
    }
  },
  "異世界オーガニックカレー": {
    id: "異世界オーガニックカレー",
    themeColor: "emerald",
    characters: {
      "由香里": {
        key: "由香里",
        displayName: "由香里",
        avatarUrl: OlUrl,
        color: "#10b981", // emerald-500
        position: "left"
      },
      "佐賀里": {
        key: "佐賀里",
        displayName: "佐賀里",
        avatarUrl: SagariUrl,
        color: "#f59e0b", // amber-500
        position: "right"
      },
      "ドヴェルグ": {
        key: "ドヴェルグ",
        displayName: "ドヴェルグ",
        avatarUrl: DvergUrl,
        color: "#6b7280", // gray-500
        position: "left"
      },
      "アル": {
        key: "アル",
        displayName: "アル",
        avatarUrl: AlUrl,
        color: "#ef4444", // red-500
        position: "right"
      },
      "魔法使い": {
        key: "魔法使い",
        displayName: "魔法使い",
        avatarUrl: AnimeMageUrl,
        color: "#c084fc", // purple-400
        position: "left"
      },
      "謎の女性": {
        key: "謎の女性",
        displayName: "謎の女性",
        avatarUrl: MysteriousWomanLightUrl,
        color: "#f8fafc", // slate-50
        position: "left"
      },
      "謎の男": {
        key: "謎の男",
        displayName: "謎の男",
        avatarUrl: AnimeMysteriousManUrl,
        color: "#475569", // slate-600
        position: "right"
      },
      "ラース": {
        key: "ラース",
        displayName: "ラース",
        avatarUrl: AnimeLarsModernUrl,
        color: "#3b82f6", // blue-500
        position: "left"
      },
      "オーガ": {
        key: "オーガ",
        displayName: "オーガ",
        avatarUrl: OgreUrl,
        color: "#166534", // green-800
        position: "right"
      },
      "雑魚オーガ": {
        key: "雑魚オーガ",
        displayName: "雑魚オーガ",
        avatarUrl: WeakOgreUrl,
        color: "#a3e635", // lime-400
        position: "right"
      },
      "マーリア": {
        key: "マーリア",
        displayName: "マーリア",
        avatarUrl: FernandaUrl,
        color: "#cbd5e1", // slate-300
        position: "left"
      },
      "フェルナンダ": {
        key: "フェルナンダ",
        displayName: "フェルナンダ",
        avatarUrl: DianeUrl,
        color: "#fecdd3", // rose-200
        position: "left"
      }
    },
    scenes: {
      "標準": TavernCafeUpdatedUrl,
      "カフェ": TavernCafeUpdatedUrl,
      "山岳": MountainPathUpdatedUrl,
      "平原": FantasyPlainsUrl,
      "城下町": CastleTownEmptyUrl,
      "都会の雑踏": AnimeCityCrowdBgUrl,
      "森の中": AnimeMedievalForestBgUrl,
      "洞窟": AnimeCaveInteriorBgUrl
    },
    items: {
      "大剣": {
        key: "大剣",
        name: "大剣",
        imageUrl: FantasyGreatswordUrl
      }
    }
  },
  "カムとムニのチキュウジン観察": {
    id: "カムとムニのチキュウジン観察",
    themeColor: "pink",
    characters: {
      "カム": {
        key: "カム",
        displayName: "カム",
        avatarUrl: PopAlienKamuUrl,
        color: "#ec4899", // pink-500
        position: "left"
      },
      "ムニ": {
        key: "ムニ",
        displayName: "ムニ",
        avatarUrl: PopAlienMuniUrl,
        color: "#f472b6", // pink-400
        position: "right"
      },
      "カムとムニ": {
        key: "カムとムニ",
        displayName: "カムとムニ",
        avatarUrl: PopAliensTogetherUrl,
        color: "#db2777", // pink-600
        position: "center"
      },
      "亜紀": {
        key: "亜紀",
        displayName: "亜紀",
        avatarUrl: AnimeAkiUrl,
        color: "#d97706",
        position: "left"
      },
      "アザラシ": {
        key: "アザラシ",
        displayName: "アザラシ",
        avatarUrl: AnimeAzarashiUrl,
        color: "#2563eb",
        position: "right"
      },
      "葉子": {
        key: "葉子",
        displayName: "葉子",
        avatarUrl: AnimeYokoUrl,
        color: "#475569",
        position: "left"
      },
      "不良ABC": {
        key: "不良ABC",
        displayName: "不良ABC",
        avatarUrl: AnimeDelinquentTrioUrl,
        color: "#dc2626",
        position: "center"
      }
    },
    scenes: {
      "標準": AnimeHouseGardenBgUrl,
      "庭": AnimeHouseGardenBgUrl
    }
  },
  "攻装騎獣ドラゴンユンボ": {
    id: "攻装騎獣ドラゴンユンボ",
    themeColor: "amber",
    characters: {
      "丸雄": {
        key: "丸雄",
        displayName: "丸雄",
        avatarUrl: MaruoUrl,
        color: "#d97706",
        position: "left"
      },
      "丸雄アフター": {
        key: "丸雄アフター",
        displayName: "丸雄アフター",
        avatarUrl: MaruoAfterUrl,
        color: "#2563eb",
        position: "right"
      }
    },
    scenes: {
      "標準": AnimeMineBgUrl,
      "鉱山": AnimeMineBgUrl
    }
  },
  "皇帝陛下のラノベ作家": {
    id: "皇帝陛下のラノベ作家",
    themeColor: "slate",
    characters: {
      "東海林肇": {
        key: "東海林肇",
        displayName: "東海林肇",
        avatarUrl: AnimeDetectiveShojiUrl,
        color: "#64748b",
        position: "left"
      }
    },
    scenes: {
      "標準": CastleTownEmptyUrl,
      "街中": CastleTownEmptyUrl
    }
  },
  "黒い森の魔法使い": {
    id: "黒い森の魔法使い",
    themeColor: "indigo",
    characters: {
      "ジーン": {
        key: "ジーン",
        displayName: "ジーン",
        avatarUrl: AnimeWizardJeanUrl,
        color: "#6d28d9", // violet-700
        position: "left"
      },
      "イシュー": {
        key: "イシュー",
        displayName: "イシュー",
        avatarUrl: AnimeBoyIssueUrl,
        color: "#38bdf8", // sky-400
        position: "right"
      }
    },
    scenes: {
      "標準": AnimeMedievalVillageBgUrl,
      "中世の田舎町": AnimeMedievalVillageBgUrl,
      "黒い森": AnimeMedievalForestBgUrl
    }
  }
};
