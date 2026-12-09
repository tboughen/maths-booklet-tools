/**
 * Booklet question cards the A7.03 family fills, in the three forms the A7.03 booklet (5 December 2026) uses: stage 1
 * (table beside the grid), fraction gradients (answer line beside the table) and scaled axes. Test fixtures only.
 */
import type { Card } from "../schema";

export const q1Template = {
  "title": "",
  "items": [
    {
      "type": "diagram",
      "diagram": {
        "tool": "graph",
        "spec": {
          "axes": {
            "x": {
              "negativeSquares": 0,
              "positiveSquares": 3,
              "unitsPerSquare": 1
            },
            "y": {
              "negativeSquares": 0,
              "positiveSquares": 5,
              "unitsPerSquare": 1
            }
          },
          "objects": [
            {
              "kind": "line",
              "start": {
                "x": 0,
                "y": 0
              },
              "end": {
                "x": 2,
                "y": 4
              }
            },
            {
              "kind": "point",
              "position": {
                "x": 0,
                "y": 0
              }
            },
            {
              "kind": "point",
              "position": {
                "x": 2,
                "y": 4
              }
            },
            {
              "kind": "segment",
              "start": {
                "x": 0,
                "y": 0
              },
              "end": {
                "x": 2,
                "y": 0
              },
              "strokeStyle": "dashed"
            },
            {
              "kind": "segment",
              "start": {
                "x": 2,
                "y": 0
              },
              "end": {
                "x": 2,
                "y": 4
              },
              "strokeStyle": "dashed"
            }
          ],
          "originLabel": "O"
        }
      }
    },
    {
      "type": "diagram",
      "diagram": {
        "tool": "ratio-table",
        "spec": {
          "columns": [
            "x →",
            "y ↑"
          ],
          "table": [
            [
              "[2]",
              "[4]"
            ],
            [
              "[1]",
              "[2]"
            ]
          ]
        }
      },
      "beside": true
    },
    {
      "type": "space",
      "kind": "working",
      "heightMm": 8
    },
    {
      "type": "answerLine",
      "prefix": "Gradient =",
      "suffix": "",
      "answer": "2",
      "inline": true
    }
  ]
} as unknown as Card;

export const q9Template = {
  "title": "",
  "items": [
    {
      "type": "diagram",
      "diagram": {
        "tool": "graph",
        "spec": {
          "axes": {
            "x": {
              "negativeSquares": 0,
              "positiveSquares": 6,
              "unitsPerSquare": 1
            },
            "y": {
              "negativeSquares": 0,
              "positiveSquares": 4,
              "unitsPerSquare": 1
            }
          },
          "objects": [
            {
              "kind": "line",
              "start": {
                "x": 0,
                "y": 2
              },
              "end": {
                "x": 3,
                "y": 3
              }
            },
            {
              "kind": "point",
              "position": {
                "x": 0,
                "y": 2
              }
            },
            {
              "kind": "point",
              "position": {
                "x": 3,
                "y": 3
              }
            },
            {
              "kind": "segment",
              "start": {
                "x": 0,
                "y": 2
              },
              "end": {
                "x": 3,
                "y": 2
              },
              "strokeStyle": "dashed"
            },
            {
              "kind": "segment",
              "start": {
                "x": 3,
                "y": 2
              },
              "end": {
                "x": 3,
                "y": 3
              },
              "strokeStyle": "dashed"
            }
          ],
          "originLabel": "O"
        }
      }
    },
    {
      "type": "diagram",
      "diagram": {
        "tool": "ratio-table",
        "spec": {
          "columns": [
            "[x →]",
            "[y ↑]"
          ],
          "table": [
            [
              "[3]",
              "[1]"
            ],
            [
              "[1]",
              "[1/3]"
            ]
          ]
        }
      }
    },
    {
      "type": "answerLine",
      "prefix": "Gradient =",
      "suffix": "",
      "answer": "{1/3}",
      "inline": false,
      "beside": true
    }
  ]
} as unknown as Card;

export const q17Template = {
  "title": "",
  "items": [
    {
      "type": "diagram",
      "diagram": {
        "tool": "graph",
        "spec": {
          "axes": {
            "x": {
              "negativeSquares": 0,
              "positiveSquares": 3,
              "unitsPerSquare": 1
            },
            "y": {
              "negativeSquares": 0,
              "positiveSquares": 5,
              "unitsPerSquare": 2
            }
          },
          "objects": [
            {
              "kind": "line",
              "start": {
                "x": 1,
                "y": 2
              },
              "end": {
                "x": 2,
                "y": 8
              }
            },
            {
              "kind": "point",
              "position": {
                "x": 1,
                "y": 2
              }
            },
            {
              "kind": "point",
              "position": {
                "x": 2,
                "y": 8
              }
            },
            {
              "kind": "segment",
              "start": {
                "x": 1,
                "y": 2
              },
              "end": {
                "x": 2,
                "y": 2
              },
              "strokeStyle": "dashed"
            },
            {
              "kind": "segment",
              "start": {
                "x": 2,
                "y": 2
              },
              "end": {
                "x": 2,
                "y": 8
              },
              "strokeStyle": "dashed"
            }
          ],
          "originLabel": "O"
        }
      }
    },
    {
      "type": "diagram",
      "diagram": {
        "tool": "ratio-table",
        "spec": {
          "columns": [
            "[x →]",
            "[y ↑]"
          ],
          "table": [
            [
              "[1]",
              "[6]"
            ],
            [
              "",
              ""
            ]
          ]
        }
      },
      "beside": true
    },
    {
      "type": "space",
      "kind": "working",
      "heightMm": 8
    },
    {
      "type": "answerLine",
      "prefix": "Gradient =",
      "suffix": "",
      "answer": "6",
      "inline": true
    }
  ]
} as unknown as Card;

