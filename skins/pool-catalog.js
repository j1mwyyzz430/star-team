const cardPools = [
  {
    "name": "只想告訴你",
    "color": "#f3a5b7",
    "cards": [
      {
        "id": "sawako-1",
        "name": "櫻花初遇",
        "rank": 0
      },
      {
        "id": "sawako-2",
        "name": "雨後繡球",
        "rank": 0
      },
      {
        "id": "sawako-3",
        "name": "夏夜花火",
        "rank": 1
      },
      {
        "id": "sawako-4",
        "name": "秋窗信箋",
        "rank": 1
      },
      {
        "id": "sawako-5",
        "name": "雪燈願望",
        "rank": 2
      }
    ]
  },
  {
    "name": "JoJo 的奇妙冒險",
    "color": "#f1bc55",
    "cards": [
      {
        "id": "jojo-1",
        "name": "空條承太郎・白金之星",
        "rank": 2,
        "clips": ["idle"]
      },
      {
        "id": "jojo-2",
        "name": "DIO・世界",
        "rank": 1
      },
      {
        "id": "jojo-3",
        "name": "東方仗助・瘋狂鑽石",
        "rank": 0
      },
      {
        "id": "jojo-4",
        "name": "喬魯諾・黃金體驗",
        "rank": 1
      },
      {
        "id": "jojo-5",
        "name": "空條徐倫・石之自由",
        "rank": 0
      }
    ]
  },
  {
    "name": "My Melody",
    "color": "#ee97c1",
    "cards": [
      {
        "id": "melody-1",
        "name": "美樂蒂・莓果甜品店",
        "rank": 0
      },
      {
        "id": "melody-2",
        "name": "美樂蒂・月光茶會",
        "rank": 1
      },
      {
        "id": "melody-3",
        "name": "美樂蒂與庫洛米・雙色糖果城",
        "rank": 2,
        "clips": ["idle"]
      },
      {
        "id": "melody-4",
        "name": "美樂蒂與 Piano・花冠牧場",
        "rank": 0
      },
      {
        "id": "melody-5",
        "name": "美樂蒂與 Flat・星糖郵局",
        "rank": 1
      }
    ]
  },
  {
    "name": "五條悟",
    "color": "#b59af7",
    "cards": [
      {
        "id": "gojo-1",
        "name": "無下限術式",
        "rank": 0
      },
      {
        "id": "gojo-2",
        "name": "術式順轉・蒼",
        "rank": 0
      },
      {
        "id": "gojo-3",
        "name": "術式反轉・赫",
        "rank": 1
      },
      {
        "id": "gojo-4",
        "name": "虛式・茈",
        "rank": 1
      },
      {
        "id": "gojo-5",
        "name": "領域展開・無量空處",
        "rank": 2,
        "clips": ["idle"]
      }
    ]
  },
  {
    "name": "Chiikawa",
    "color": "#8ed3ac",
    "cards": [
      {
        "id": "chiikawa-1",
        "name": "吉伊卡哇・星星草地",
        "rank": 2,
        "clips": ["idle"]
      },
      {
        "id": "chiikawa-2",
        "name": "小八・雨後探路",
        "rank": 0
      },
      {
        "id": "chiikawa-3",
        "name": "兔兔・布丁飛躍",
        "rank": 1
      },
      {
        "id": "chiikawa-4",
        "name": "小桃鼠・月果森林",
        "rank": 1
      },
      {
        "id": "chiikawa-5",
        "name": "海獺・雪夜草莓",
        "rank": 0
      }
    ]
  }
];
const poolRanks = ['稀有', '史詩', '傳說'];
const poolWeights = [30, 16, 8];
const poolCatalog = new Map(cardPools.flatMap(pool => pool.cards.map(card => [card.id, {
 ...card, color: pool.color, dark: '#211932', fx: 'spark', tier: 1, pattern: 'diamond',
 art: 0, artwork: './skins/pools/' + card.id + '.webp', pool: pool.name
}])));
function validPoolCards(student) {
 const ids = student.poolCards ?? [];
 return Array.isArray(ids) && new Set(ids).size === ids.length && ids.every(id => poolCatalog.has(id))
  && (student.poolEquipped === undefined || ids.includes(student.poolEquipped));
}
