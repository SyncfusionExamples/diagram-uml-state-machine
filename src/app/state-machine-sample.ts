import {
  UmlStateBehaviorType,
  UmlStateMachineDiagramModel,
  UmlStatePseudostateType,
  UmlStateType
} from '@syncfusion/ej2-diagrams';

export function createStateMachineSample(): UmlStateMachineDiagramModel {
  return {
    name: 'Media player',
    validationMode: 'Warn' as never,
    showBehaviors: true,
    states: [
      {
        id: 'idle',
        name: 'Idle',
        offsetX: 205,
        offsetY: 210,
        behaviors: [{ type: UmlStateBehaviorType.Do, behavior: 'pollForCommands()' }]
      },
      {
        id: 'active',
        name: 'Active',
        type: UmlStateType.Orthogonal,
        offsetX: 650,
        offsetY: 330,
        width: 430,
        height: 340,
        regions: [
          {
            id: 'audio',
            name: 'Audio',
            states: [
              { id: 'playing', name: 'Playing', offsetX: 120, offsetY: 95 },
              { id: 'paused', name: 'Paused', offsetX: 120, offsetY: 220 }
            ],
            pseudostates: [{ id: 'audioStart', type: UmlStatePseudostateType.Initial, offsetX: 35, offsetY: 95 }],
            transitions: [
              { id: 'audioBegin', sourceId: 'audioStart', targetId: 'playing' },
              { id: 'audioPause', sourceId: 'playing', targetId: 'paused', trigger: 'pause' },
              { id: 'audioResume', sourceId: 'paused', targetId: 'playing', trigger: 'resume', guard: 'hasMedia' }
            ]
          },
          {
            id: 'display',
            name: 'Display',
            states: [
              { id: 'rendering', name: 'Rendering', offsetX: 120, offsetY: 95 },
              { id: 'screenSaver', name: 'Screen saver', offsetX: 120, offsetY: 220 }
            ],
            pseudostates: [{ id: 'displayStart', type: UmlStatePseudostateType.Initial, offsetX: 35, offsetY: 95 }],
            transitions: [
              { id: 'displayBegin', sourceId: 'displayStart', targetId: 'rendering' },
              { id: 'displayIdle', sourceId: 'rendering', targetId: 'screenSaver', trigger: 'idle' }
            ]
          }
        ]
      },
      { id: 'decoder', name: 'Decoder', type: UmlStateType.Submachine, submachineId: 'decodeFlow', offsetX: 1060, offsetY: 210 },
      { id: 'finished', type: UmlStateType.Final, offsetX: 1060, offsetY: 520 }
    ],
    pseudostates: [
      { id: 'start', type: UmlStatePseudostateType.Initial, offsetX: 70, offsetY: 210 },
      { id: 'decision', type: UmlStatePseudostateType.Choice, offsetX: 870, offsetY: 520 },
      { id: 'stop', type: UmlStatePseudostateType.Terminate, offsetX: 1240, offsetY: 520 }
    ],
    transitions: [
      { id: 'startIdle', sourceId: 'start', targetId: 'idle' },
      { id: 'play', sourceId: 'idle', targetId: 'active', trigger: 'play', guard: 'mediaReady', effect: 'startPlayback()' },
      { id: 'stopPlayback', sourceId: 'active', targetId: 'decoder', trigger: 'stop', kind: 'External' as never },
      { id: 'decodeDone', sourceId: 'decoder', targetId: 'decision', trigger: 'decoded' },
      { id: 'complete', sourceId: 'decision', targetId: 'finished', guard: 'endOfQueue' },
      { id: 'continue', sourceId: 'decision', targetId: 'stop', guard: 'else' }
    ],
    submachines: [
      {
        id: 'decodeFlow',
        name: 'Decode flow',
        states: [{ id: 'decode', name: 'Decode frame', offsetX: 180, offsetY: 150 }],
        pseudostates: [{ id: 'decodeStart', type: UmlStatePseudostateType.Initial, offsetX: 65, offsetY: 150 }],
        transitions: [{ id: 'decodeEnter', sourceId: 'decodeStart', targetId: 'decode' }]
      }
    ],
    notes: [
      {
        id: 'parallelNote',
        text: 'Audio and display regions run in parallel.',
        annotatedElementIds: ['active'],
        offsetX: 650,
        offsetY: 570,
        width: 230,
        height: 56
      }
    ]
  };
}
