import {
  UmlStateBehaviorType,
  UmlStateEventType,
  UmlStateMachineDiagramModel,
  UmlStatePseudostateType,
  UmlStateType
} from '@syncfusion/ej2-diagrams';

/** A colour family used to group related states on the canvas. */
export type Tone = 'blue' | 'violet' | 'teal' | 'amber' | 'rose' | 'slate';

const tones: Record<Tone, { fill: string; stroke: string; text: string }> = {
  blue: { fill: '#EEF4FF', stroke: '#4F7CFF', text: '#1E3A8A' },
  violet: { fill: '#F4F0FF', stroke: '#8B6CF6', text: '#4C1D95' },
  teal: { fill: '#E9FBF5', stroke: '#14B88A', text: '#065F46' },
  amber: { fill: '#FFF8E8', stroke: '#F0A020', text: '#7C4A03' },
  rose: { fill: '#FFF1F3', stroke: '#F0506E', text: '#881337' },
  slate: { fill: '#FFFFFF', stroke: '#A3B1C6', text: '#0F172A' }
};

/** Fill, outline and text colour of a state in the given tone. */
export function toned(tone: Tone): { style: object; textStyle: object } {
  const t = tones[tone];
  return {
    style: { fill: t.fill, strokeColor: t.stroke, strokeWidth: 1.5 },
    textStyle: { color: t.text, fontSize: 12, fontFamily: 'Inter, Segoe UI, sans-serif' }
  };
}

const ink = '#0F172A';
const dot = { style: { fill: ink, strokeColor: ink } };
const choice = { style: { fill: '#FFFFFF', strokeColor: ink, strokeWidth: 1.5 } };
const bar = { style: { fill: ink, strokeColor: ink } };
const finalStyle = { style: { fill: ink, strokeColor: ink } };
const note = {
  style: { fill: '#FFFBEA', strokeColor: '#E8C34A', strokeWidth: 1 },
  textStyle: { color: '#6B5310', fontSize: 11, fontFamily: 'Inter, Segoe UI, sans-serif' }
};

/** Shared look of every transition: a calm slate line with a soft label. */
export const transitionLook = {
  style: { strokeColor: '#334155', strokeWidth: 1.4 },
  textStyle: { color: '#334155', fontSize: 11, fill: '#F7F9FC', fontFamily: 'Inter, Segoe UI, sans-serif' }
};

function t(id: string, sourceId: string, targetId: string, extra: Record<string, unknown> = {}): Record<string, unknown> {
  return { id, sourceId, targetId, ...transitionLook, ...extra };
}

export interface StateMachineTemplate {
  id: string;
  title: string;
  subtitle: string;
  highlights: string[];
  create: () => UmlStateMachineDiagramModel;
}

/** E-commerce order lifecycle: timer event, choice with retry, orthogonal regions and a completion transition. */
function orderLifecycle(): UmlStateMachineDiagramModel {
  return {
    name: 'Order lifecycle',
    validationMode: 'Warn' as never,
    showBehaviors: true,
    states: [
      {
        id: 'cart', name: 'Shopping cart', offsetX: 210, offsetY: 210, width: 180, ...toned('blue'),
        behaviors: [{ type: UmlStateBehaviorType.Entry, behavior: 'recalculateTotals()' }],
        internalTransitions: [{ id: 'addItem', trigger: 'addItem', effect: 'updateTotals()' }]
      },
      {
        id: 'checkout', name: 'Checkout', offsetX: 470, offsetY: 210, width: 170, ...toned('blue'),
        behaviors: [{ type: UmlStateBehaviorType.Do, behavior: 'validateAddress()' }]
      },
      {
        id: 'paymentFailed', name: 'Payment failed', offsetX: 650, offsetY: 410, width: 170, ...toned('rose'),
        behaviors: [{ type: UmlStateBehaviorType.Entry, behavior: 'notifyCustomer()' }]
      },
      {
        id: 'fulfilment', name: 'Fulfilment', type: UmlStateType.Orthogonal,
        offsetX: 1000, offsetY: 210, width: 470, height: 330, ...toned('slate'),
        regions: [
          {
            id: 'warehouse', name: 'Warehouse',
            textStyle: { color: '#0F766E', bold: true, fontSize: 12 },
            pseudostates: [{ id: 'whStart', type: UmlStatePseudostateType.Initial, offsetX: 117, offsetY: 45, ...dot }],
            states: [
              { id: 'picking', name: 'Picking', offsetX: 117, offsetY: 115, ...toned('teal') },
              { id: 'packing', name: 'Packing', offsetX: 117, offsetY: 205, ...toned('teal') },
              { id: 'whDone', type: UmlStateType.Final, offsetX: 117, offsetY: 275, ...finalStyle }
            ],
            transitions: [
              t('whBegin', 'whStart', 'picking'),
              t('picked', 'picking', 'packing', { trigger: 'picked' }),
              t('packed', 'packing', 'whDone', { trigger: 'packed' })
            ]
          },
          {
            id: 'billing', name: 'Billing',
            textStyle: { color: '#6D28D9', bold: true, fontSize: 12 },
            pseudostates: [{ id: 'billStart', type: UmlStatePseudostateType.Initial, offsetX: 117, offsetY: 45, ...dot }],
            states: [
              { id: 'invoicing', name: 'Invoicing', offsetX: 117, offsetY: 115, ...toned('violet') },
              { id: 'captured', name: 'Payment captured', offsetX: 117, offsetY: 205, width: 140, ...toned('violet') },
              { id: 'billDone', type: UmlStateType.Final, offsetX: 117, offsetY: 275, ...finalStyle }
            ],
            transitions: [
              t('billBegin', 'billStart', 'invoicing'),
              t('invoiced', 'invoicing', 'captured', { trigger: 'invoiced' }),
              t('settled', 'captured', 'billDone', { trigger: 'settled' })
            ]
          }
        ]
      },
      {
        id: 'shipped', name: 'Shipped', offsetX: 1000, offsetY: 490, width: 170, ...toned('amber'),
        behaviors: [{ type: UmlStateBehaviorType.Do, behavior: 'trackParcel()' }]
      },
      {
        id: 'delivered', name: 'Delivered', offsetX: 1000, offsetY: 620, width: 170, ...toned('teal'),
        behaviors: [{ type: UmlStateBehaviorType.Entry, behavior: 'sendReceipt()' }]
      },
      {
        id: 'cancelled', name: 'Cancelled', offsetX: 650, offsetY: 620, width: 170, ...toned('rose'),
        behaviors: [{ type: UmlStateBehaviorType.Entry, behavior: 'refundCustomer()' }]
      },
      { id: 'done', type: UmlStateType.Final, offsetX: 1180, offsetY: 620, ...finalStyle },
      { id: 'abandoned', type: UmlStateType.Final, offsetX: 210, offsetY: 410, ...finalStyle }
    ],
    pseudostates: [
      { id: 'start', type: UmlStatePseudostateType.Initial, offsetX: 50, offsetY: 210, ...dot },
      { id: 'paymentResult', type: UmlStatePseudostateType.Choice, offsetX: 650, offsetY: 210, ...choice }
    ],
    transitions: [
      t('open', 'start', 'cart'),
      t('checkoutStart', 'cart', 'checkout', { trigger: 'checkout', guard: 'hasItems' }),
      t('timeout', 'cart', 'abandoned', { trigger: 'after(30 min)', eventType: UmlStateEventType.Time, effect: 'sendReminder()' }),
      t('pay', 'checkout', 'paymentResult', { trigger: 'pay' }),
      t('approved', 'paymentResult', 'fulfilment', { guard: 'approved' }),
      t('declined', 'paymentResult', 'paymentFailed', { guard: 'else' }),
      t('retry', 'paymentFailed', 'checkout', { trigger: 'retry', guard: 'attempts < 3' }),
      t('giveUp', 'paymentFailed', 'cancelled', { trigger: 'cancel' }),
      t('dispatch', 'fulfilment', 'shipped', { effect: 'notifyCarrier()' }),
      t('arrive', 'shipped', 'delivered', { trigger: 'delivered' }),
      t('close', 'delivered', 'done', { trigger: 'close' })
    ],
    notes: [
      {
        id: 'parallelNote', text: 'Warehouse and billing run in parallel. The order ships when both regions finish.',
        annotatedElementIds: ['fulfilment'], offsetX: 1330, offsetY: 490, width: 180, height: 70, ...note
      }
    ]
  } as unknown as UmlStateMachineDiagramModel;
}

/** Document approval: fork and join bars for two parallel reviews, then a guarded choice. */
function documentApproval(): UmlStateMachineDiagramModel {
  return {
    name: 'Document approval',
    validationMode: 'Warn' as never,
    showBehaviors: true,
    states: [
      {
        id: 'draft', name: 'Draft', offsetX: 210, offsetY: 260, width: 160, ...toned('blue'),
        behaviors: [{ type: UmlStateBehaviorType.Do, behavior: 'editContent()' }]
      },
      {
        id: 'legal', name: 'Legal review', offsetX: 600, offsetY: 150, width: 170, ...toned('violet'),
        behaviors: [{ type: UmlStateBehaviorType.Do, behavior: 'checkCompliance()' }]
      },
      {
        id: 'finance', name: 'Finance review', offsetX: 600, offsetY: 370, width: 170, ...toned('violet'),
        behaviors: [{ type: UmlStateBehaviorType.Do, behavior: 'checkBudget()' }]
      },
      {
        id: 'published', name: 'Published', offsetX: 1110, offsetY: 150, width: 190, ...toned('teal'),
        behaviors: [{ type: UmlStateBehaviorType.Entry, behavior: 'notifySubscribers()' }]
      },
      {
        id: 'revision', name: 'Needs revision', offsetX: 900, offsetY: 560, width: 170, ...toned('amber'),
        behaviors: [{ type: UmlStateBehaviorType.Entry, behavior: 'assignToAuthor()' }]
      },
      {
        id: 'archived', name: 'Archived', offsetX: 1180, offsetY: 560, width: 170, ...toned('slate'),
        behaviors: [{ type: UmlStateBehaviorType.Entry, behavior: 'lockDocument()' }]
      },
      { id: 'end', type: UmlStateType.Final, offsetX: 1330, offsetY: 150, ...finalStyle }
    ],
    pseudostates: [
      { id: 'start', type: UmlStatePseudostateType.Initial, offsetX: 80, offsetY: 260, ...dot },
      { id: 'split', type: UmlStatePseudostateType.Fork, orientation: 'Vertical', height: 300, offsetX: 420, offsetY: 260, ...bar },
      { id: 'merge', type: UmlStatePseudostateType.Join, orientation: 'Vertical', height: 300, offsetX: 790, offsetY: 260, ...bar },
      { id: 'decision', type: UmlStatePseudostateType.Choice, offsetX: 900, offsetY: 260, ...choice }
    ],
    transitions: [
      t('create', 'start', 'draft'),
      t('submit', 'draft', 'split', { trigger: 'submit', effect: 'lockEditing()' }),
      t('toLegal', 'split', 'legal'),
      t('toFinance', 'split', 'finance'),
      t('legalDone', 'legal', 'merge'),
      t('financeDone', 'finance', 'merge'),
      t('decide', 'merge', 'decision'),
      t('approve', 'decision', 'published', { guard: 'allApproved' }),
      t('reject', 'decision', 'revision', { guard: 'else' }),
      t('resubmit', 'revision', 'draft', { trigger: 'resubmit' }),
      t('expire', 'published', 'end', { trigger: 'after(1 year)', eventType: UmlStateEventType.Time }),
      t('withdraw', 'revision', 'archived', { trigger: 'withdraw' })
    ],
    notes: [
      {
        id: 'reviewNote', text: 'The join waits until legal and finance have both signed off.',
        annotatedElementIds: ['merge'], offsetX: 600, offsetY: 260, width: 170, height: 60, ...note
      }
    ]
  } as unknown as UmlStateMachineDiagramModel;
}

/** Media player: orthogonal playback regions, a submachine state and a terminate pseudostate. */
function mediaPlayer(): UmlStateMachineDiagramModel {
  return {
    name: 'Media player',
    validationMode: 'Warn' as never,
    showBehaviors: true,
    states: [
      {
        id: 'idle', name: 'Idle', offsetX: 220, offsetY: 300, width: 170, ...toned('slate'),
        behaviors: [{ type: UmlStateBehaviorType.Do, behavior: 'pollForCommands()' }]
      },
      {
        id: 'active', name: 'Active', type: UmlStateType.Orthogonal,
        offsetX: 760, offsetY: 300, width: 470, height: 330, ...toned('slate'),
        regions: [
          {
            id: 'audio', name: 'Audio', textStyle: { color: '#1D4ED8', bold: true, fontSize: 12 },
            pseudostates: [{ id: 'audioStart', type: UmlStatePseudostateType.Initial, offsetX: 117, offsetY: 45, ...dot }],
            states: [
              {
                id: 'playing', name: 'Playing', offsetX: 117, offsetY: 125, width: 160, ...toned('blue'),
                internalTransitions: [{ id: 'volume', trigger: 'volume', effect: 'setVolume()' }]
              },
              {
                id: 'paused', name: 'Paused', offsetX: 117, offsetY: 245, width: 160, ...toned('amber'),
                behaviors: [{ type: UmlStateBehaviorType.Entry, behavior: 'saveCursor()' }]
              }
            ],
            transitions: [
              t('audioBegin', 'audioStart', 'playing'),
              t('audioPause', 'playing', 'paused', { trigger: 'pause' })
            ]
          },
          {
            id: 'display', name: 'Display', textStyle: { color: '#047857', bold: true, fontSize: 12 },
            pseudostates: [{ id: 'displayStart', type: UmlStatePseudostateType.Initial, offsetX: 117, offsetY: 45, ...dot }],
            states: [
              {
                id: 'rendering', name: 'Rendering', offsetX: 117, offsetY: 125, width: 160, ...toned('teal'),
                behaviors: [{ type: UmlStateBehaviorType.Do, behavior: 'drawFrame()' }]
              },
              { id: 'screenSaver', name: 'Screen saver', offsetX: 117, offsetY: 245, width: 160, ...toned('violet') }
            ],
            transitions: [
              t('displayBegin', 'displayStart', 'rendering'),
              t('displayIdle', 'rendering', 'screenSaver', { trigger: 'after(5 min)', eventType: UmlStateEventType.Time })
            ]
          }
        ]
      },
      {
        id: 'loader', name: 'Load next track', type: UmlStateType.Submachine, submachineId: 'loadFlow',
        offsetX: 1180, offsetY: 90, width: 170, ...toned('violet')
      },
      { id: 'finished', type: UmlStateType.Final, offsetX: 1180, offsetY: 510, ...finalStyle }
    ],
    pseudostates: [
      { id: 'start', type: UmlStatePseudostateType.Initial, offsetX: 50, offsetY: 300, ...dot },
      { id: 'queue', type: UmlStatePseudostateType.Choice, offsetX: 1180, offsetY: 300, ...choice },
      { id: 'powerOff', type: UmlStatePseudostateType.Terminate, offsetX: 220, offsetY: 510 }
    ],
    transitions: [
      t('boot', 'start', 'idle'),
      t('play', 'idle', 'active', { trigger: 'play', guard: 'mediaReady', effect: 'startPlayback()' }),
      t('trackEnd', 'active', 'queue', { trigger: 'trackEnded' }),
      t('more', 'queue', 'loader', { guard: 'queueHasItems' }),
      t('empty', 'queue', 'finished', { guard: 'else' }),
      t('loaded', 'loader', 'active', { trigger: 'loaded', connectorType: 'Bezier' }),
      t('shutdown', 'idle', 'powerOff', { trigger: 'powerOff' })
    ],
    submachines: [
      {
        id: 'loadFlow', name: 'Load next track',
        states: [{ id: 'fetch', name: 'Fetch track', offsetX: 180, offsetY: 150 }],
        pseudostates: [{ id: 'fetchStart', type: UmlStatePseudostateType.Initial, offsetX: 65, offsetY: 150 }],
        transitions: [{ id: 'fetchEnter', sourceId: 'fetchStart', targetId: 'fetch' }]
      }
    ],
    notes: [
      {
        id: 'parallelNote', text: 'Audio and display regions run in parallel inside Active.',
        annotatedElementIds: ['active'], offsetX: 760, offsetY: 535, width: 200, height: 56, ...note
      }
    ]
  } as unknown as UmlStateMachineDiagramModel;
}

export const stateMachineTemplates: StateMachineTemplate[] = [
  {
    id: 'order', title: 'Order lifecycle', subtitle: 'E-commerce',
    highlights: ['Orthogonal regions', 'Timer event', 'Choice and retry'],
    create: orderLifecycle
  },
  {
    id: 'approval', title: 'Document approval', subtitle: 'Workflow',
    highlights: ['Fork and join', 'Parallel reviews', 'Guarded choice'],
    create: documentApproval
  },
  {
    id: 'media', title: 'Media player', subtitle: 'Device',
    highlights: ['Submachine state', 'Parallel regions', 'Terminate'],
    create: mediaPlayer
  }
];
