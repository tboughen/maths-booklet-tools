/**
 * A booklet question card the A7.10 rate family fills: the A7.10 booklet's stage 2 Your turn Q1 (8 December 2026).
 * Test fixture only.
 */
import type { Card } from "../schema";

export const rateTemplate = {
  "title": "",
  "items": [
    {
      "type": "text",
      "text": "Find the rate from 0 to 5 minutes."
    },
    {
      "type": "diagram",
      "diagram": {
        "tool": "graph",
        "spec": {
          "axes": {
            "x": {
              "negativeSquares": 0,
              "positiveSquares": 4,
              "unitsPerSquare": 5,
              "title": "Time (minutes)"
            },
            "y": {
              "negativeSquares": 0,
              "positiveSquares": 4,
              "unitsPerSquare": 10,
              "title": "Depth (cm)"
            }
          },
          "objects": [
            {
              "kind": "curve",
              "points": [
                {
                  "x": 0,
                  "y": 10
                },
                {
                  "x": 5,
                  "y": 20
                },
                {
                  "x": 10,
                  "y": 30
                },
                {
                  "x": 15,
                  "y": 20
                },
                {
                  "x": 20,
                  "y": 20
                }
              ]
            },
            {
              "kind": "point",
              "position": {
                "x": 0,
                "y": 10
              }
            },
            {
              "kind": "point",
              "position": {
                "x": 5,
                "y": 20
              }
            }
          ],
          "originLabel": "0"
        }
      }
    },
    {
      "type": "diagram",
      "diagram": {
        "tool": "ratio-table",
        "spec": {
          "columns": [
            "Time (min) →",
            "Depth (cm) ↑"
          ],
          "table": [
            [
              "[5]",
              "[10]"
            ],
            [
              "1",
              "[2]"
            ]
          ],
          "steps": [
            "right: [÷ 5]"
          ]
        }
      }
    }
  ]
} as unknown as Card;
