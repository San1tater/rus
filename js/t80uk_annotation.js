/* 載具配置：t80uk (由載具標注編輯器 v2.0 生成) */
/* - 車輪完整圓形旋轉 + 遮罩下緣鏡像補全
 * - trackMask：車體遮罩折線（遮住輪子上半部），與履帶滾動無關
 * - trackLoop：履帶環多邊形（閉合），遊戲端需按此多邊形執行擦除與貼圖
 * - trackScroll：沿 trackLoop 弧長參數化滾動（原圖紋理，方向正向）
 * - fusion：融合車門（純實色多邊形）
 * - missiles：單發實體導彈
 * - muzzles[].angle：砲管仰角（度），遊戲端 _setupMuzzles 讀取後驅動曳光／煙jet 方向
 */
const VEHICLE_ANNOTATION_T80UK = {
  "id": "t80uk",
  "orientation": "right",
  "imageSize": {
    "w": 790,
    "h": 235
  },
  "hull": {
    "x0": 0.0542,
    "x1": 0.7211
  },
  "trackMask": {
    "enabled": true,
    "points": [
      {
        "x": 0.0393,
        "y": 0.6669
      },
      {
        "x": 0.1034,
        "y": 0.7556
      },
      {
        "x": 0.6887,
        "y": 0.7688
      },
      {
        "x": 0.7266,
        "y": 0.7294
      }
    ]
  },
  "trackLoop": {
    "points": [
      {
        "x": 0.0751,
        "y": 0.6514
      },
      {
        "x": 0.072,
        "y": 0.8014
      },
      {
        "x": 0.1001,
        "y": 0.8897
      },
      {
        "x": 0.1662,
        "y": 0.9978
      },
      {
        "x": 0.6043,
        "y": 1
      },
      {
        "x": 0.6961,
        "y": 0.8348
      },
      {
        "x": 0.7158,
        "y": 0.7127
      }
    ]
  },
  "trackScroll": {
    "enabled": true,
    "direction": -1,
    "spacing": 0.06,
    "darkAlpha": 0.28,
    "lightAlpha": 0.12,
    "followWheel": 0,
    "useTexture": true,
    "textureX0": 0.382,
    "textureX1": 0.3961,
    "textureY0": 0.9172,
    "textureY1": 1,
    "bandHeight": 0.08,
    "textureOpacity": 0.85,
    "useStripes": true,
    "stripeStrength": 0.25
  },
  "renderOrder": [
    "image",
    "eraseOriginalTrack",
    "trackScroll",
    "wheels",
    "trackMask",
    "doors",
    "muzzles",
    "effects"
  ],
  "weapons": [
    {
      "id": "pkt",
      "name": "7.62mm PKT",
      "type": "機槍",
      "caliber": "7.62mm"
    },
    {
      "id": "nsvt",
      "name": "12.7mm NSVT",
      "type": "機槍",
      "caliber": "12.7mm"
    },
    {
      "id": "2a46m1",
      "name": "125mm 2A46M-1",
      "type": "主炮",
      "caliber": "125mm"
    }
  ],
  "wheels": [
    {
      "cx": 0.1144,
      "cy": 0.7521,
      "r": 0.0341,
      "rotSpeed": 1
    },
    {
      "cx": 0.1842,
      "cy": 0.8519,
      "r": 0.0341,
      "rotSpeed": 1
    },
    {
      "cx": 0.2607,
      "cy": 0.8506,
      "r": 0.0341,
      "rotSpeed": 1
    },
    {
      "cx": 0.3485,
      "cy": 0.8504,
      "r": 0.0341,
      "rotSpeed": 1
    },
    {
      "cx": 0.4257,
      "cy": 0.8506,
      "r": 0.0341,
      "rotSpeed": 1
    },
    {
      "cx": 0.5171,
      "cy": 0.8536,
      "r": 0.0341,
      "rotSpeed": 1
    },
    {
      "cx": 0.5937,
      "cy": 0.8384,
      "r": 0.0341,
      "rotSpeed": 1
    },
    {
      "cx": 0.6712,
      "cy": 0.7097,
      "r": 0.0341,
      "rotSpeed": 1
    }
  ],
  "doors": {
    "upper": [],
    "lower": [],
    "hatch": [
      {
        "polygon": [
          {
            "x": 0.3313,
            "y": 0.25
          },
          {
            "x": 0.3313,
            "y": 0.2304
          },
          {
            "x": 0.342,
            "y": 0.2082
          },
          {
            "x": 0.3618,
            "y": 0.2008
          },
          {
            "x": 0.3702,
            "y": 0.2082
          },
          {
            "x": 0.3766,
            "y": 0.2165
          },
          {
            "x": 0.3785,
            "y": 0.2308
          },
          {
            "x": 0.3713,
            "y": 0.253
          },
          {
            "x": 0.3625,
            "y": 0.2691
          },
          {
            "x": 0.3471,
            "y": 0.2691
          },
          {
            "x": 0.3384,
            "y": 0.2608
          }
        ],
        "fillColor": "#000000",
        "hingeP1": {
          "x": 0.3471,
          "y": 0.2691
        },
        "hingeP2": {
          "x": 0.3625,
          "y": 0.2691
        },
        "hingeEdgeIdx": 8,
        "openRotation": 90,
        "frontUses": "image_crop",
        "backUses": "solid_color",
        "flipDirection": "outward"
      }
    ],
    "fusion": []
  },
  "missiles": [],
  "weaponAreas": [
    {
      "id": "o8gnx3wf",
      "polygon": [
        {
          "x": 0.5204,
          "y": 0.3685
        },
        {
          "x": 0.5364,
          "y": 0.4185
        },
        {
          "x": 0.5474,
          "y": 0.4334
        },
        {
          "x": 0.5646,
          "y": 0.4882
        },
        {
          "x": 1.0052,
          "y": 0.4625
        },
        {
          "x": 1.0044,
          "y": 0.3691
        }
      ],
      "name": "武器 1",
      "weaponId": "2a46m1",
      "recoilDist": 0.1
    }
  ],
  "muzzles": [
    {
      "x": 1,
      "y": 0.4179,
      "name": "槍口 1",
      "weaponId": "2a46m1",
      "layerOrder": "above",
      "angle": 0
    },
    {
      "x": 0.546,
      "y": 0.1021,
      "name": "槍口 2",
      "weaponId": "nsvt",
      "layerOrder": "above",
      "angle": 0
    },
    {
      "x": 0.5435,
      "y": 0.4307,
      "name": "槍口 3",
      "weaponId": "pkt",
      "layerOrder": "above",
      "angle": 0
    }
  ],
  "btrDoorTimeline": {
    "cycle": 20,
    "segments": [
      {
        "t0": 0,
        "t1": 1,
        "mode": "closed"
      },
      {
        "t0": 1,
        "t1": 2,
        "mode": "open"
      },
      {
        "t0": 2,
        "t1": 3.5,
        "mode": "holdOpen"
      },
      {
        "t0": 3.5,
        "t1": 4.5,
        "mode": "close"
      },
      {
        "t0": 4.5,
        "t1": 12,
        "mode": "closed"
      },
      {
        "t0": 12,
        "t1": 13,
        "mode": "open"
      },
      {
        "t0": 13,
        "t1": 14.5,
        "mode": "holdOpen"
      },
      {
        "t0": 14.5,
        "t1": 15.5,
        "mode": "close"
      },
      {
        "t0": 15.5,
        "t1": 20,
        "mode": "closed"
      }
    ]
  }
};
