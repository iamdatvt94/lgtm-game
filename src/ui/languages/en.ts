/**
 * Every text of the interface, by the screen that shows it. A text with a number, an amount or a
 * name in it is a function, because languages put them in different places. A function that takes
 * `Part` gives the text in pieces, so that the page can mark the part in the middle.
 *
 * Never translated: code, inputs, results, names of agents and of the company, LGTM, amounts of
 * money, and the text to share.
 */
type Pieces<Part> = (string | Part)[];

export const name = 'English';

export const en = {
  page: {
    title: 'LGTM: the last human code reviewer',
    skip: 'Skip to the test bench',
    museum: 'Visit your bug museum',
    toStart: 'Back to the start',
    toReport: 'Back to the report',
  },
  language: {
    label: 'Language',
    /** `name` is the language that was chosen, in its own words. */
    failed: (name: string) => `${name} did not load. The game goes on without it. Try again later.`,
    /** These two stand on the intro of every language but English. The second is a link. */
    isNew: 'This translation is new.',
    suggest: 'Suggest a better text',
  },
  intro: {
    title: 'You are the last human code reviewer.',
    lead: (requests: number) =>
      `Everyone else here is an AI agent. Tonight they want you to approve ${requests} pull requests. Read each change, then approve it or type an input that breaks it.`,
    start: 'Start the shift',
    noAccount: 'No account.',
    worth: 'What your judgement is worth',
    breaks: 'Break a bad change',
    ships: 'Approve a good change',
    misses: 'Try an input, find nothing',
    blocks: 'Block, no proof',
    outage: 'Approve a bug',
    outageWorth: 'You will read about it',
    name: 'Name your company',
  },
  bar: {
    practice: 'Practice',
    shift: (number: number) => `Shift ${number}`,
    tonight: (number: number) => `Night shift ${number}`,
    request: (number: number, all: number) => `Request ${number} of ${all}`,
    results: (well: number, wrong: number) => `${well} went well, ${wrong} went wrong.`,
    balance: 'Company balance',
    soundOn: 'Sound on',
    soundOff: 'Sound off',
  },
  request: {
    must: 'What it must do',
    wroteIt: <Part>(agent: Part): Pieces<Part> => [agent, ', the agent who wrote it'],
    rules: (count: number) => `Full rules (${count})`,
    approved: 'Approved',
    changes: 'Changes, line by line',
    /** Hidden words before a changed line. They end with a space, because the code follows. */
    removed: 'Removed: ',
    added: 'Added: ',
    /** Only shown in another language than English, for a puzzle without a translation. */
    onlyEnglish: 'This request is only in English so far.',
  },
  bench: {
    label: 'Test bench',
    ask: 'Try to break it',
    run: 'Run',
    running: 'Running both versions…',
    /** `price` is an amount such as $2,000. */
    missCosts: (price: string) => `A miss costs ${price}.`,
    /** The same for phones, as short as it can be. */
    missCostsShort: (price: string) => `Miss −${price}`,
    triesLeft: (left: number) => `${left} ${left === 1 ? 'try' : 'tries'} left`,
    decide: 'Or decide now',
    spent: 'No tries left. Approve it or block it.',
    approve: 'Approve',
    approvePays: (amount: string) => `${amount}, or an outage`,
    block: 'Block, no proof',
    blockCosts: (amount: string) => `${amount} either way`,
    refused: 'That input is not allowed. No charge.',
    broken: 'The sandbox broke, not the code. No charge.',
    again: 'Run it again.',
    differ: 'The copies differ.',
    match: 'The copies match.',
    missed: (price: string) => `No bug found, −${price}.`,
    charged: (price: string) => `${price} charged.`,
    example: 'This is the example, so no charge.',
    tried: 'You tried this before, so no charge.',
    bothReturned: <Part>(value: Part): Pieces<Part> => ['Both versions returned ', value],
    bothThrew: <Part>(error: Part): Pieces<Part> => ['Both versions threw ', error],
    bothNeverFinished: 'Both versions never finished',
    /** Follows `bothReturned`, or `bothThrew`. */
    leftInputAs: <Part>(input: Part): Pieces<Part> => [' and left the input as ', input],
    /** The same as whole sentences, for a screen reader. */
    spokenReturned: (value: string) => `Both versions returned ${value}.`,
    spokenThrew: (error: string) => `Both versions threw ${error}.`,
    spokenNeverFinished: 'Both versions never finished.',
    spokenTriesLeft: (left: number) => `${left} ${left === 1 ? 'try' : 'tries'} left.`,
    clues: 'Your clues',
    editAgain: 'Edit this input again',
    clueReturned: (value: string) => `both returned ${value}`,
    clueThrew: (error: string) => `both threw ${error}`,
    clueNeverFinished: 'both never finished',
  },
  /** Pictures: the drawing of the input, and the two lanes. Short words, because the room is small. */
  lanes: {
    empty: 'Your input is drawn here as you type.',
    typing: 'Still typing? This will be drawn once it is a complete value.',
    oldCode: 'Old code',
    newCode: 'New code',
    throws: (message: string) => `Throws ${message}`,
    neverFinishes: 'Never finishes',
    extra: (number: number) => `extra ${number}`,
    /** Before a value, so they end with a space. `short` is for very narrow screens. */
    still: { long: 'Input still ', short: 'Still ' },
    now: { long: 'Input now ', short: 'Now ' },
    /** What one part of a list is, when the puzzle has no word of its own for it. */
    item: 'item',
    /** Which part differs. `short` is for narrow screens. */
    different: (each: string, number: number) => ({
      long: `Different from ${each} ${number}`,
      short: `${each.charAt(0).toUpperCase()}${each.slice(1)} ${number}`,
    }),
    nothing: 'nothing',
    more: (count: number) => `and ${count} more`,
    emptyList: 'empty list',
  },
  /** What a run did, as the save keeps it in English. */
  results: {
    unknown: 'Unknown: the call failed',
    moreCharacters: (count: string) => `(${count} more characters)`,
  },
  verdict: {
    label: 'Verdict',
    broken: { stamp: 'Broken', heading: 'You broke it before the customers did.' },
    blockedBug: { stamp: 'Blocked', heading: 'You were right, but you had no proof.' },
    blockedClean: { stamp: 'Blocked', heading: 'There was nothing wrong with it.' },
    approvedBug: { stamp: 'Incident', heading: 'You approved a bug.' },
    approvedClean: { stamp: 'Shipped', heading: 'It shipped, and nothing happened.' },
    next: 'Next request',
    end: 'End the shift',
    bankrupt: 'Face the consequences',
    parts: (decision: string, misses: number, cost: string) =>
      `${decision} for the decision, ${cost} for ${misses === 1 ? '1 miss' : `${misses} misses`}`,
    wasWrong: 'What was wrong',
    wasFine: 'Why it was fine',
    readAgain: 'Read the change again',
    input: 'Input',
    oldCode: 'Old code',
    newCode: 'New code',
    inputAfterOld: 'Input after the old code',
    inputAfterNew: 'Input after the new code',
    wouldHaveCaught: 'This input would have caught it',
    wouldHaveProved: 'This input would have proved it',
  },
  outage: {
    status: <Part>(company: Part): Pieces<Part> => [company, ' status'],
    major: 'Major outage',
    approved: 'You approved the change.',
    found: 'A customer found the bug.',
    assigned: 'An agent was assigned. It is the same agent.',
  },
  report: {
    over: 'The shift is over.',
    reload: 'Reload the page to read the report.',
    shift: (number: number) => `Shift ${number} report`,
    practice: 'Practice shift report',
    bankrupt: {
      title: 'The company is out of money.',
      remark: 'The agents have been let go. They are writing a pull request about it.',
    },
    survived: {
      title: 'The company survived the night, barely.',
      remark: 'It would have more money if you had stayed home. Management has noticed.',
    },
    thriving: {
      title: 'The company is better off with you.',
      remark: 'Management is surprised, and has asked an agent to find out what you do.',
    },
    overShift: (amount: string) => `${amount} over the shift`,
    request: 'Request',
    outcome: 'Outcome',
    money: 'Money',
    notDecided: 'Not decided',
    share: 'Result to share',
    copy: 'Copy result',
    copied: 'Copied. No spoilers in it.',
    copyFailed: 'The browser refused. Select the text and copy it yourself.',
    practise: 'Practice in random order',
    practiseAgain: 'Practice again',
    leavePractice: 'Back to today’s result',
    allRequests: 'Practice draws from every request on file.',
    sameRequests:
      'Practice is these same requests in another order. There are no others on file yet.',
    noChange: 'It does not change today’s result.',
    nextShift: 'The next shift starts at midnight UTC. You are on it. There is nobody else.',
  },
  museum: {
    title: 'Your bug museum',
    failed: 'The museum did not load. Your bugs are safe in this browser. Try later.',
    count: (caught: number, escaped: number) => `${caught} caught, ${escaped} escaped.`,
    onlyHere: 'Kept in this browser only.',
    empty: 'Nothing on the walls yet',
    emptyLead: 'Every bug you catch, or let through, is hung here with the input that exposed it.',
    start: 'Start a shift',
    caught: (shift: number, attempt: number) => `Caught in shift ${shift} on try ${attempt}.`,
    escaped: (shift: number) => `Escaped in shift ${shift}.`,
    cost: (amount: string) => `It cost ${amount}.`,
    costWithMisses: (amount: string) => `It cost ${amount}, misses included.`,
    show: 'Show how it broke',
    hide: 'Hide how it broke',
    shown: 'The input and what it did follow the button.',
    failedToRun: 'The sandbox broke, not the code. Try again.',
    yourInput: 'Your input',
    anInput: 'An input that shows it',
  },
  /** The picture of the company, for people who do not see it. */
  company: {
    label: 'Your company',
    closed: (name: string) => `${name} has closed.`,
    atNight: (name: string) => `${name} at night.`,
    atDawn: (name: string) => `${name} at dawn.`,
    news: {
      caught: 'A bug in a jar has joined the collection.',
      'shipped-clean': 'The company has grown a little.',
      'shipped-bug': 'Smoke is coming out of one room.',
      blocked: 'The stack of blocked paper has grown.',
    },
    oneLight: 'Only the office still has light.',
    someDark: 'Some of the rooms are dark.',
    allLight: 'All the lights are on.',
    rain: 'It is raining.',
    caught: (count: number) =>
      count === 1 ? '1 caught bug is on display.' : `${count} caught bugs are on display.`,
    clean: (count: number) =>
      count === 1 ? '1 good change has made it grow.' : `${count} good changes have made it grow.`,
    outages: (count: number) =>
      count === 1 ? '1 outage has left a mark.' : `${count} outages have left a mark.`,
    blocked: (count: number) =>
      count === 1
        ? '1 blocked request is on the pile.'
        : `${count} blocked requests are on the pile.`,
  },
};

/** What every language must give. A text that is missing, or that has another shape, is a type error. */
export type Texts = typeof en;
