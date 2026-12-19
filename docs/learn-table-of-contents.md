# Learn Curriculum Table of Contents

This is a navigable index of the live **JavaScript Fundamentals** track. Curriculum source files are runtime-loaded YAML under [`content/javascript/learn/`](../content/javascript/learn/).

## Track overview

- Track: **JavaScript Fundamentals**
- Track ID: `javascript-fundamentals`
- Regular sections: 23
- Regular lessons: 151
- Regular challenges: 245
- LeetCode pattern lessons: 23
- LeetCode challenges: 109
- Total curriculum entries: 174 lessons and 354 challenges across 24 sections

## 1. Getting Started

Type, run, break, and fix tiny programs until every line and symbol is understandable. This is the required-platform-capabilities vertical slice (docs/15-vertical-slice-preprod-plan.md).

Source: [`content/javascript/learn/sections/getting-started.yaml`](../content/javascript/learn/sections/getting-started.yaml)

### Say Hello
- Call console.log to print text.
  - **Say Hello** (`js-print-text-001`)
### Change the Message
- Edit an existing string literal.
  - **Change the Message** (`js-edit-text-002`)
### Print a Number
- Print a number literal — no quotes needed.
  - **Print a Number** (`js-print-number-003`)
### Create a Score
- Declare a variable and assign it a value.
  - **Create a Score** (`js-create-variable-004`)
### Print Your Score
- Read a variable's value back out with console.log.
  - **Print Your Score** (`js-print-variable-005`)
### Add a Name
- Declare a second variable, this time holding a string.
  - **Add a Name** (`js-second-variable-006`)
### Bonus Points
- Combine two variables with an arithmetic operator.
  - **Bonus Points** (`js-arithmetic-007`)
### Predict the Output
- Print the exact text a short program should produce.
  - **Print the Greeting** (`js-predict-output-hello-124`)
  - **Join Two Words** (`js-getting-started-101`)
  - **Print Rectangle Area** (`js-getting-started-102`)

## 2. Values, Types & Operators

Master JavaScript primitives, type checking with typeof, nullish coalescing, and logical operators.

Source: [`content/javascript/learn/sections/values-and-operators.yaml`](../content/javascript/learn/sections/values-and-operators.yaml)

### Type Inspection
- Inspect primitive data types using typeof.
  - **Inspect Value Types** (`js-check-type-010`)
  - **Handle Null & Undefined** (`js-null-check-011`)
### String Concatenation
- Join strings and values into a single message.
  - **Build a Label** (`js-string-concat-033`)
### Logical Operators & Fallbacks
- Combine conditions with logical AND and nullish coalescing.
  - **Door Guard Logic** (`js-logical-and-012`)
  - **Default Nickname Fallback** (`js-nullish-coalescing-013`)
### Comparisons & Arithmetic
- Practice strict equality and everyday numeric operators.
  - **Strict Equality Check** (`js-strict-equal-096`)
  - **Even With Modulo** (`js-modulo-even-097`)
  - **Average Two Numbers** (`js-average-two-098`)
### Transfer Your Comparison Skills
- Apply strict equality in a new ticket-matching scenario.
  - **Matching Ticket Codes** (`js-transfer-values-operators-110`)
### Range & Boolean Checks
- Combine comparison operators to validate numeric bounds.
  - **Check Inclusive Range** (`js-values-101`)

## 3. Variables, Scope & Function Design

Master const vs let reassignment, function parameters, return mechanics, and clean guard clauses.

Source: [`content/javascript/learn/sections/variables-and-functions.yaml`](../content/javascript/learn/sections/variables-and-functions.yaml)

### Reassignment & Mutability
- Choose between const and let when updating variable values over time.
  - **Fix Constant Reassignment Bug** (`js-const-vs-let-014`)
### Define and Return
- Write a function that returns a value to its caller.
  - **Greet by Name** (`js-define-greet-023`)
### Parameters and Arguments
- Accept multiple inputs and use them inside a function.
  - **Add Two Numbers** (`js-add-params-024`)
### Calling Functions
- Call one function from another and use its return value.
  - **Double Then Add** (`js-call-double-025`)
### Local Scope
- Keep temporary values inside a function with local variables.
  - **Compute with a Local Total** (`js-local-scope-026`)
### Clean Guard Clauses
- Return early from functions to handle invalid input boundaries cleanly.
  - **Refactor with Guard Clauses** (`js-guard-clause-015`)
### Arrow Helpers
- Write small reusable functions with clear return values.
  - **Triple With Arrow** (`js-arrow-triple-099`)
  - **Max of Two** (`js-max-of-two-100`)
### Transfer Your Function Skills
- Build a short label with a return value in a new scenario.
  - **Seat Label** (`js-transfer-functions-111`)
  - **Apply Capped Discount** (`js-vars-fn-101`)

## 4. Making Decisions

Compare values and choose which code should run.

Source: [`content/javascript/learn/sections/decisions.yaml`](../content/javascript/learn/sections/decisions.yaml)

### Check the Score
- Use a comparison and if statement to make a decision.
  - **Check the Score** (`js-first-condition-009`)
### Two Paths with Else
- Use if and else to choose between two outcomes.
  - **Open or Closed** (`js-else-branch-018`)
### Multiple Branches
- Choose among more than two outcomes with else if.
  - **Letter Grade** (`js-else-if-grade-019`)
### Compound Conditions
- Combine comparisons inside an if decision.
  - **Weekend Matinee** (`js-compound-and-020`)
### Ternary Expressions
- Express a two-way choice in a single expression.
  - **Pass or Fail Label** (`js-ternary-label-021`)
### Truthy and Falsy
- Treat values as true or false in a decision.
  - **Show Message if Present** (`js-truthy-message-022`)
### Transfer Your Variables Skills
- Apply variable and number knowledge in a different setting without answer structure.
  - **Pack for the Trip** (`js-transfer-variables-008`)
### More Branching
- Combine OR logic and clamp values with clear branches.
  - **Free Shipping Check** (`js-compound-or-101`)
  - **Clamp a Score** (`js-clamp-score-102`)
### Debug a Comparison Bug
- Fix a broken eligibility check that uses the wrong operator.
  - **Fix Adult Check** (`js-debug-comparison-125`)
### Transfer Your Branching Skills
- Choose a label with if/else in a new scenario.
  - **Day or Night Mode** (`js-transfer-conditionals-112`)

## 5. Arrays, Objects & Data Formatting

Learn array indexing and mutation, higher-order array methods (map/filter/reduce), object property access, then immutable updates and structured transformations.

Source: [`content/javascript/learn/sections/collections-and-objects.yaml`](../content/javascript/learn/sections/collections-and-objects.yaml)

### First Array Item
- Read the first element with zero-based indexing.
  - **Pick the First Item** (`js-array-first-elem-001`)
### Array Indexing
- Read values from arrays using zero-based indexes.
  - **First and Last Items** (`js-array-index-027`)
### Array Length
- Use length to reason about how many items an array holds.
  - **Count the Items** (`js-array-length-028`)
### Mutating Arrays with Push
- Add an item to the end of an existing array.
  - **Append with Push** (`js-array-push-029`)
### Transform With Map
- Build a new array by transforming each element.
  - **Double Each Number** (`js-array-map-double-120`)
### Keep Matches With Filter
- Build a new array of elements that pass a test.
  - **Keep Even Numbers** (`js-array-filter-evens-121`)
### Accumulate With Reduce
- Fold an array into a single value.
  - **Sum With Reduce** (`js-array-reduce-sum-122`)
### Transfer Your Array Methods
- Map labels in a new catalog scenario.
  - **Price Tags** (`js-transfer-array-methods-123`)
### Create and Read Objects
- Build an object and read its properties.
  - **Build a Player** (`js-object-create-030`)
### Update Object Properties
- Change a property on an existing object.
  - **Bump the Score** (`js-object-update-031`)
### Arrays of Objects
- Read a property from an object stored inside an array.
  - **First Player Name** (`js-array-of-objects-032`)
### Immutable Array Operations
- Add items to arrays without mutating original state references.
  - **Add Item Immutably** (`js-array-push-immutable-016`)
### Object Property Mapping
- Transform raw user records into formatted application DTO objects.
  - **Format User Profile Object** (`js-object-transform-017`)
### Collection Helpers
- Read object keys and copy array slices without mutation.
  - **Count Object Keys** (`js-object-keys-count-103`)
### Transfer Your Array Skills
- Read ends of a list in a packing scenario.
  - **First and Last Packing Items** (`js-transfer-collections-113`)
### Reverse an Array
- Return a new array with values in reverse order.
  - **Reverse an Array** (`js-interview-reverse-array-001`)
### Move Zeros
- Partition an array so zeros move to the end.
  - **Move Zeroes** (`js-interview-move-zeros-001`)
### Sorted Squares
- Square sorted values and keep the result ordered.
  - **Squares of a Sorted Array** (`js-interview-sorted-squares-001`)
### Valid Anagram
- Compare character inventories of two strings.
  - **Valid Anagram** (`js-interview-is-anagram-001`)

## 6. Loops & Iteration

Repeat work with for, while, and for...of. Build totals, scan lists, and stop early with break.

Source: [`content/javascript/learn/sections/loops-and-iteration.yaml`](../content/javascript/learn/sections/loops-and-iteration.yaml)

### Sum with a For Loop
- Walk indexes and accumulate a total.
  - **Sum the Numbers** (`js-for-sum-034`)
### While Loops
- Keep looping while a condition stays true.
  - **Count Down to Zero** (`js-while-countdown-035`)
### For...Of
- Iterate values directly without managing indexes.
  - **Join Words** (`js-for-of-join-036`)
### Early Break
- Stop a loop as soon as the answer is found.
  - **Find First Match** (`js-loop-break-find-037`)
### More Loop Patterns
- Count matches, skip values with continue, and build products.
  - **Count Odd Numbers** (`js-count-odds-104`)
  - **Skip Negatives** (`js-continue-skip-105`)
  - **Product 1 to N** (`js-product-range-106`)
### Transfer Your Loop Skills
- Accumulate a total in a new scoring scenario.
  - **Total Match Points** (`js-transfer-loops-114`)
### Count Even Numbers
- Count matching values while iterating an array.
  - **Count Even Numbers** (`js-interview-count-evens-001`)
### Maximum Value
- Track a running maximum across an array scan.
  - **Maximum Value** (`js-interview-max-value-001`)
### Transpose Matrix
- Practice nested loops by flipping rows and columns.
  - **Transpose Matrix** (`js-interview-transpose-matrix-001`)

## 7. Scope & Closures

Understand where variables live, how shadowing works, and how functions can remember values from outer scopes.

Source: [`content/javascript/learn/sections/scope-and-closures.yaml`](../content/javascript/learn/sections/scope-and-closures.yaml)

### Shadowing
- An inner variable can hide an outer one with the same name.
  - **Prefer the Outer Label** (`js-scope-shadow-038`)
  - **Fix Loop Closure Capture** (`js-scope-101`)
### Closures
- A returned function can remember values from its outer scope.
  - **Make an Adder** (`js-make-adder-039`)
  - **Closure Counter** (`js-closure-counter-040`)
  - **Once Wrapper** (`js-scope-102`)
### More Scope & Closures
- Capture multipliers, greeters, and private toggles in closures.
  - **Make Multiplier** (`js-make-multiplier-107`)
  - **Make Greeter** (`js-make-greeter-108`)
  - **Private Toggle** (`js-private-toggle-109`)
  - **Private Account Balance** (`js-scope-103`)
  - **Prefixed History Logger** (`js-scope-104`)

## 8. Errors & Debugging

Read failures, catch them safely, and write defensive checks that keep programs from crashing on bad input.

Source: [`content/javascript/learn/sections/errors-and-debugging.yaml`](../content/javascript/learn/sections/errors-and-debugging.yaml)

### Try and Catch
- Recover when parsing throws.
  - **Safe JSON Parse** (`js-safe-parse-041`)
  - **Safe JSON Parse With Default** (`js-err-101`)
### Error Messages
- Read the message from a caught error.
  - **Report the Error Message** (`js-try-catch-message-042`)
  - **Classify Error Name** (`js-err-103`)
### Defensive Checks
- Guard against invalid input before doing work.
  - **Safe Divide** (`js-defensive-divide-043`)
  - **Require Non-Empty String** (`js-err-102`)
### More Error Handling
- Throw useful errors and recover with fallbacks.
  - **Require Positive** (`js-require-positive-110`)
  - **Call With Fallback** (`js-with-fallback-111`)
  - **Safe Length** (`js-safe-length-112`)
  - **Cleanup With Finally** (`js-err-104`)

## 9. Classes

Design classes that guarantee their own rules: constructors that refuse invalid input, private state, named factories, side-effect-free getters, explicit serialization, and the judgement to use plain functions when no state needs protecting.

Source: [`content/javascript/learn/sections/classes.yaml`](../content/javascript/learn/sections/classes.yaml)

### Constructors and Invariants
- Validate before assigning so an invalid object can never exist.
  - **Temperature Reading** (`js-cls-001`)
  - **Half-Built Accounts** (`js-cls-002`)
### Private State
- Use
  - **Bank Account** (`js-cls-003`)
  - **Genuine Tickets** (`js-cls-004`)
### Static Members and Factories
- Named constructors and class-level helpers that don't belong to one instance.
  - **Money Factories** (`js-cls-005`)
  - **Named Ranges** (`js-cls-006`)
### Getters and Serialization
- Reading a property never changes anything, and saving an object is an explicit contract.
  - **The Getter That Sorted** (`js-cls-007`)
  - **Session Round Trip** (`js-cls-008`)
### Classes or Functions
- A class earns its place by protecting state; stateless logic belongs in functions.
  - **Unclassing Utilities** (`js-cls-009`)
  - **When State Earns a Class** (`js-cls-010`)
### Independent Practice
- Design a complete class on your own.
  - **Inventory Ledger** (`js-transfer-classes-011`)

## 10. DOM & Browser

Create elements, update text on the page, and respond to simple click events inside the isolated browser preview.

Source: [`content/javascript/learn/sections/dom-and-browser.yaml`](../content/javascript/learn/sections/dom-and-browser.yaml)

### Create Elements
- Build a DOM node and attach it to the preview root.
  - **Create a Paragraph** (`js-dom-create-paragraph-044`)
### Update Text
- Find an existing element and change what it shows.
  - **Update the Title** (`js-dom-update-text-045`)
### Click Events
- Run code when a button is clicked.
  - **Click to Confirm** (`js-dom-button-click-046`)
### More DOM Practice
- Build buttons, set classes, and toggle text from clicks.
  - **Create a Button** (`js-dom-create-button-113`)
  - **Set a Class Name** (`js-dom-set-class-114`)
  - **Toggle Text On Click** (`js-dom-toggle-text-115`)
### Status Panel
- Render a status element from a function, then update it from a click.
  - **Show Status** (`js-project-status-show-001`)
  - **Mark Ready** (`js-project-status-update-002`)
### Lists & Class Toggling
- Build lists dynamically and toggle CSS classes on interaction.
  - **Render List Items** (`js-dom-101`)
  - **Toggle Class on Click** (`js-dom-102`)

## 11. Async & APIs

Move from callbacks to Promises and async/await, then shape JSON API payloads safely.

Source: [`content/javascript/learn/sections/async-and-apis.yaml`](../content/javascript/learn/sections/async-and-apis.yaml)

### Callbacks
- Pass a function into another function to customize behavior.
  - **Apply a Callback** (`js-callback-apply-047`)
### Promises
- Return a Promise that resolves to a value.
  - **Resolve a Value** (`js-promise-resolve-048`)
### Async Await
- Pause until a Promise settles, then continue.
  - **Await Then Double** (`js-async-double-049`)
### API JSON Shaping
- Pull fields out of a JSON API payload.
  - **Read the User Name** (`js-parse-api-json-050`)
### More Async Practice
- Chain thenables, await failures safely, and wait on Promise.all.
  - **Then Add One** (`js-promise-then-add-116`)
  - **Await With Fallback** (`js-async-safe-117`)
  - **Await Both Labels** (`js-promise-all-labels-118`)
  - **Async Map Results** (`js-async-101`)
  - **Async Fallback Request** (`js-async-102`)
  - **Collect Fulfilled Results** (`js-async-103`)

## 12. Data Structures

Use Maps and Sets for lookups, then model stacks and queues with arrays.

Source: [`content/javascript/learn/sections/data-structures.yaml`](../content/javascript/learn/sections/data-structures.yaml)

### Map Lookups
- Store and retrieve values by key with Map.
  - **Count with a Map** (`js-map-count-051`)
### Set Membership
- Keep only unique values with Set.
  - **Unique Values** (`js-set-unique-052`)
### Stack LIFO
- Push and pop from the end of an array to model a stack.
  - **Reverse with a Stack** (`js-stack-reverse-053`)
### Queue FIFO
- Enqueue at the end and dequeue from the front.
  - **Process a Queue** (`js-queue-process-054`)
### More Data Structures
- Practice Map lookups, Set overlap, linked-list walking, and tree counts.
  - **Map Get Or Default** (`js-map-lookup-119`)
  - **Shared Set Values** (`js-set-overlap-120`)
  - **Linked List Length** (`js-list-length-121`)
  - **Count Tree Nodes** (`js-tree-count-122`)
### Contains Duplicate
- Use a Set to detect whether any value repeats.
  - **Contains Duplicate** (`js-interview-contains-duplicate-001`)
### Character Frequency
- Count characters with a Map or object tally.
  - **Character Frequency** (`js-interview-char-frequency-001`)
### Valid Parentheses
- Apply a stack to match opening and closing brackets.
  - **Valid Parentheses** (`js-interview-valid-parentheses-001`)
### Reverse Linked List
- Rewire next pointers to reverse a singly linked list.
  - **Reverse Linked List** (`js-interview-reverse-linked-list-001`)
### Linked List Cycle
- Detect a cycle with fast and slow pointers.
  - **Linked List Cycle** (`js-interview-linked-list-cycle-001`)

## 13. Algorithms & Problem Solving

Practice linear search, binary search, sliding windows, and simple recursion.

Source: [`content/javascript/learn/sections/algorithms-and-problem-solving.yaml`](../content/javascript/learn/sections/algorithms-and-problem-solving.yaml)

### Linear Search
- Scan from left to right until a match is found.
  - **Linear Search** (`js-linear-search-055`)
### Binary Search
- Cut a sorted search space in half each step.
  - **Binary Search** (`js-binary-search-056`)
### Sliding Window
- Maintain a running window sum in linear time.
  - **Max Subarray Sum of Size K** (`js-sliding-window-sum-057`)
### Recursion Basics
- Solve a problem by calling the same function on a smaller input.
  - **Recursive Sum** (`js-recursion-sum-058`)
### More Algorithm Patterns
- Practice two pointers, hash frequency, recursion, and a greedy scan.
  - **Array Palindrome** (`js-two-pointers-palindrome-123`)
  - **Most Common Value** (`js-freq-most-common-124`)
  - **Recursive Factorial** (`js-recursion-factorial-125`)
  - **Farthest Reach** (`js-greedy-max-reach-126`)
### Find the Target Index
- Independent linear-scan practice for locating a target.
  - **Find the Target Index** (`js-interview-find-index-001`)
### Running Sum
- Build a prefix-sum array as an algorithms intro.
  - **Running Sum of 1D Array** (`js-interview-running-sum-001`)

## 14. LeetCode Challenges

Recognizable algorithmic interview practice organized by pattern.

Source: [`content/javascript/learn/leetcode/`](../content/javascript/learn/leetcode/)

### Arrays & Strings

- **Longest Common Prefix** (`js-interview-longest-common-prefix-001`) — medium, standard
- **Merge Sorted Arrays** (`js-interview-merge-sorted-arrays-001`) — medium, standard
- **Rotate Array** (`js-interview-rotate-array-001`) — medium, standard
- **First Missing Positive** (`js-interview-first-missing-positive-001`) — hard, advanced

### Two Pointers

- **Two Sum on Sorted Array** (`js-interview-two-sum-sorted-001`) — easy, standard
- **Valid Palindrome** (`js-interview-valid-palindrome-001`) — easy, standard
- **Container With Most Water** (`js-interview-container-water-001`) — medium, standard
- **3Sum** (`js-interview-three-sum-001`) — medium, standard
- **Trapping Rain Water** (`js-interview-trapping-rain-water-001`) — hard, advanced

### Hash Maps

- **Two Sum with Hash Map** (`js-interview-two-sum-hash-001`) — easy, standard
- **Group Anagrams** (`js-interview-group-anagrams-001`) — medium, standard
- **Longest Consecutive Sequence** (`js-interview-longest-consecutive-001`) — medium, standard

### Sliding Window

- **Maximum Window Sum** (`js-interview-max-window-sum-001`) — easy, standard
- **Longest Repeating Character Replacement** (`js-interview-character-replacement-001`) — medium, standard
- **Longest Unique Substring** (`js-interview-longest-unique-001`) — medium, standard
- **Minimum Window Substring** (`js-interview-min-window-substring-001`) — hard, advanced
- **Sliding Window Maximum** (`js-interview-sliding-window-max-001`) — hard, advanced

### Stacks

- **Daily Temperatures** (`js-interview-daily-temperatures-001`) — medium, standard
- **Next Greater Element** (`js-interview-next-greater-001`) — medium, standard

### Prefix Sums

- **Range Sum Query** (`js-interview-range-sum-001`) — easy, standard
- **Product of Array Except Self** (`js-interview-product-except-self-001`) — medium, standard
- **Subarray Sum Equals K** (`js-interview-subarray-sum-k-001`) — medium, standard

### Binary Search

- **Binary Search** (`js-interview-binary-search-001`) — easy, standard
- **Find Minimum in Rotated Sorted Array** (`js-interview-find-min-rotated-001`) — medium, standard
- **Search a 2D Matrix** (`js-interview-search-2d-matrix-001`) — medium, standard
- **Search in Rotated Sorted Array** (`js-interview-search-rotated-001`) — medium, standard

### Sorting

- **Can Attend Meetings** (`js-interview-can-attend-meetings-001`) — medium, standard
- **Kth Smallest Via Sort** (`js-interview-kth-smallest-sort-001`) — medium, standard
- **Sort Colors** (`js-interview-sort-colors-001`) — medium, standard
- **Largest Number** (`js-interview-largest-number-001`) — hard, advanced

### Intervals

- **Meeting Rooms** (`js-interview-meeting-rooms-001`) — easy, intro
- **Insert Interval** (`js-interview-insert-interval-001`) — medium, standard
- **Meeting Rooms II** (`js-interview-meeting-rooms-ii-001`) — medium, standard
- **Merge Intervals** (`js-interview-merge-intervals-001`) — medium, standard
- **Non-overlapping Intervals** (`js-interview-non-overlapping-intervals-001`) — medium, standard

### Linked Lists

- **Merge Two Sorted Lists** (`js-interview-merge-two-lists-001`) — easy, standard
- **Palindrome Linked List** (`js-interview-palindrome-list-001`) — easy, standard
- **Copy List with Random Pointer** (`js-interview-copy-random-list-001`) — medium, standard
- **Remove Nth Node From End of List** (`js-interview-remove-nth-from-end-001`) — medium, standard

### Binary Trees

- **Invert Binary Tree** (`js-interview-invert-tree-001`) — easy, intro
- **Same Tree** (`js-interview-same-tree-001`) — easy, intro
- **Maximum Depth of Binary Tree** (`js-interview-max-depth-001`) — easy, standard
- **Path Sum** (`js-interview-path-sum-001`) — easy, standard
- **Subtree of Another Tree** (`js-interview-subtree-of-another-001`) — easy, standard
- **Construct Binary Tree from Preorder and Inorder** (`js-interview-build-tree-001`) — medium, standard
- **Validate Binary Search Tree** (`js-interview-is-bst-001`) — medium, standard
- **Kth Smallest Element in a BST** (`js-interview-kth-smallest-bst-001`) — medium, standard
- **Lowest Common Ancestor** (`js-interview-lowest-common-ancestor-001`) — medium, standard
- **Diameter of Binary Tree** (`js-interview-tree-diameter-001`) — medium, standard
- **Binary Tree Maximum Path Sum** (`js-interview-max-path-sum-001`) — hard, advanced
- **Serialize and Deserialize Binary Tree** (`js-interview-serialize-tree-001`) — hard, advanced

### Heaps & Priority Queues

- **Last Stone Weight** (`js-interview-last-stone-weight-001`) — easy, intro
- **K Closest Points to Origin** (`js-interview-k-closest-001`) — medium, standard
- **Kth Largest Element** (`js-interview-kth-largest-001`) — medium, standard
- **Top K Frequent Elements** (`js-interview-top-k-frequent-001`) — medium, standard
- **Find Median from Data Stream** (`js-interview-find-median-stream-001`) — hard, advanced

### Breadth-First Search

- **Minimum Depth of Binary Tree** (`js-interview-min-depth-001`) — easy, intro
- **01 Matrix** (`js-interview-01-matrix-001`) — medium, standard
- **Binary Tree Level Order** (`js-interview-level-order-001`) — medium, standard
- **Rotting Oranges** (`js-interview-rotting-oranges-001`) — medium, standard
- **Word Ladder** (`js-interview-word-ladder-001`) — hard, advanced

### Depth-First Search

- **Connected Components** (`js-interview-connected-components-001`) — medium, standard
- **Number of Islands** (`js-interview-num-islands-001`) — medium, standard
- **Surrounded Regions** (`js-interview-surrounded-regions-001`) — medium, standard

### Graphs

- **Clone Graph** (`js-interview-clone-graph-001`) — medium, standard
- **Pacific Atlantic Water Flow** (`js-interview-pacific-atlantic-001`) — medium, standard

### Union-Find

- **Find if Path Exists in Graph** (`js-interview-path-exists-001`) — easy, intro
- **Graph Valid Tree** (`js-interview-graph-valid-tree-001`) — medium, standard
- **Number of Provinces** (`js-interview-number-of-provinces-001`) — medium, standard
- **Redundant Connection** (`js-interview-redundant-connection-001`) — medium, standard
- **Swim in Rising Water** (`js-interview-swim-in-water-001`) — hard, advanced

### Topological Sort

- **Topological Sort** (`js-interview-topo-sort-001`) — easy, intro
- **Course Schedule** (`js-interview-course-schedule-001`) — medium, standard
- **Course Schedule II** (`js-interview-course-schedule-ii-001`) — medium, standard
- **Alien Dictionary** (`js-interview-alien-dictionary-001`) — hard, advanced

### Shortest Path

- **Shortest Path Length in Unweighted Graph** (`js-interview-shortest-path-length-001`) — easy, intro
- **Cheapest Flights Within K Stops** (`js-interview-cheapest-flights-001`) — medium, standard
- **Network Delay Time** (`js-interview-network-delay-001`) — medium, standard

### Dynamic Programming

- **Climbing Stairs** (`js-interview-climb-stairs-001`) — easy, standard
- **Min Cost Climbing Stairs** (`js-interview-min-cost-climbing-001`) — easy, standard
- **Coin Change** (`js-interview-coin-change-001`) — medium, standard
- **Decode Ways** (`js-interview-decode-ways-001`) — medium, standard
- **House Robber** (`js-interview-house-robber-001`) — medium, standard
- **House Robber II** (`js-interview-house-robber-ii-001`) — medium, standard
- **Longest Increasing Subsequence** (`js-interview-lis-001`) — medium, standard
- **Longest Common Subsequence** (`js-interview-longest-common-subsequence-001`) — medium, standard
- **Maximum Product Subarray** (`js-interview-max-product-subarray-001`) — medium, standard
- **Maximum Subarray** (`js-interview-max-subarray-001`) — medium, standard
- **Unique Paths** (`js-interview-unique-paths-001`) — medium, standard
- **Word Break** (`js-interview-word-break-001`) — medium, standard
- **Edit Distance** (`js-interview-edit-distance-001`) — hard, advanced

### Backtracking

- **Letter Combinations of a Phone Number** (`js-interview-letter-combinations-001`) — easy, intro
- **Combination Sum** (`js-interview-combination-sum-001`) — medium, standard
- **Generate Parentheses** (`js-interview-generate-parentheses-001`) — medium, standard
- **Permutations** (`js-interview-permutations-001`) — medium, standard
- **Subsets** (`js-interview-subsets-001`) — medium, standard
- **Word Search** (`js-interview-word-search-001`) — medium, standard

### Greedy

- **Best Time to Buy and Sell Stock** (`js-interview-max-profit-001`) — easy, standard
- **Gas Station** (`js-interview-gas-station-001`) — medium, standard
- **Jump Game** (`js-interview-jump-game-001`) — medium, standard
- **Jump Game II** (`js-interview-jump-game-ii-001`) — medium, standard
- **Task Scheduler** (`js-interview-task-scheduler-001`) — medium, standard

### Design

- **Implement Trie** (`js-interview-implement-trie-001`) — medium, standard
- **LRU Cache** (`js-interview-lru-cache-001`) — medium, standard
- **Min Stack** (`js-interview-min-stack-001`) — medium, standard
- **Time Based Key-Value Store** (`js-interview-time-based-kv-001`) — medium, standard

### Matrices

- **Rotate Image** (`js-interview-rotate-image-001`) — medium, standard
- **Set Matrix Zeroes** (`js-interview-set-matrix-zeroes-001`) — medium, standard
- **Spiral Matrix** (`js-interview-spiral-matrix-001`) — medium, standard

## 15. Software Design

Break work into helpers, update state immutably, and compose small pure functions.

Source: [`content/javascript/learn/sections/software-design.yaml`](../content/javascript/learn/sections/software-design.yaml)

### Functional Decomposition
- Extract a helper so the main function stays readable.
  - **Extract a Helper** (`js-design-helper-059`)
### State Updates
- Return new state instead of mutating the old object.
  - **Immutable Score Update** (`js-design-state-060`)
### Composition
- Pipe the output of one pure function into another.
  - **Compose Two Functions** (`js-design-compose-061`)
### Pure Helpers & Immutable Updates
- Extract pure calculations and update nested collections without mutation.
  - **Order Subtotal & Total** (`js-design-101`)
  - **Immutable Todo Toggle** (`js-design-102`)
  - **Pure Discount Helper** (`js-design-103`)
### Validation & Guard Clauses
- Separate validation from formatting and flatten conditionals with early returns.
  - **Separate Validation & Formatting** (`js-design-104`)
  - **Guard Clauses for Authorization** (`js-design-105`)
### Lookup Tables & Config Normalization
- Replace branching with data-driven tables and normalize raw configuration objects.
  - **Shipping Rate Lookup Table** (`js-design-106`)
  - **Normalize Server Config** (`js-design-107`)

## 16. Class Design and Lifecycle

Design classes with explicit dependencies, safe subscriptions and predictable resource cleanup.

Source: [`content/javascript/learn/sections/class-design.yaml`](../content/javascript/learn/sections/class-design.yaml)

### Composition over Inheritance
- Delegate behavior to collaborators rather than extending a hierarchy.
  - **Flattening the Hierarchy** (`js-cls-101`)
  - **Fragile Base Class** (`js-cls-102`)
### Dependency Injection
- Supply dependencies explicitly and validate required operations.
  - **Order Service with Fakes** (`js-cls-103`)
  - **Missing Collaborator** (`js-cls-104`)
### Lifecycle and Teardown
- Manage state transitions and clean up resources.
  - **Start Once, Dispose Once** (`js-cls-105`)
  - **One Abort, Every Listener** (`js-cls-106`)
### Observable State
- Subscribe, publish snapshots and unsubscribe safely.
  - **Subscribable Store** (`js-cls-107`)
  - **Unsubscribe Mid-Notify** (`js-cls-108`)
### Request Cancellation
- Cancel obsolete requests and guard against stale results.
  - **Latest Search Wins** (`js-cls-109`)
### Independent Practice
- Combine subscriptions and asynchronous resource ownership.
  - **Live Price Ticker** (`js-transfer-lifecycle-110`)

## 17. Software Composition

Practice senior assembly patterns: boundaries, separation of concerns, events, repositories, adapters, and async composition.

Source: [`content/javascript/learn/sections/software-composition.yaml`](../content/javascript/learn/sections/software-composition.yaml)

### Modules & Boundaries
- Expose a small public API and hide internal state.
  - **Counter Module Boundary** (`js-comp-boundary-062`)
  - **Read-Only Config Module** (`js-comp1-101`)
### Separation of Concerns
- Keep domain logic pure and separate from presentation.
  - **Domain Then Present** (`js-comp-soc-063`)
### Event-Driven Design
- Decouple publishers from subscribers with a tiny event bus.
  - **Mini Event Bus** (`js-comp-events-064`)
  - **Unsubscribe Event Bus** (`js-comp1-102`)
### Repositories
- Hide storage details behind a small repository API.
  - **In-Memory Repository** (`js-comp-repo-065`)
  - **Repository Remove and List** (`js-comp1-103`)
### Adapter Pattern
- Normalize different input shapes behind one interface.
  - **User DTO Adapter** (`js-comp-adapter-066`)
### Async Composition
- Run independent async work together with Promise.all.
  - **Parallel Loads** (`js-comp-promise-all-067`)
  - **Sequential Async Pipeline** (`js-comp1-104`)

## 18. Software Composition II

Continue senior assembly practice: composition wrappers, contracts, stores, pipelines, service layers, and retry-style failure design.

Source: [`content/javascript/learn/sections/software-composition-ii.yaml`](../content/javascript/learn/sections/software-composition-ii.yaml)

### Composition Over Inheritance
- Build behavior by wrapping small functions instead of subclassing.
  - **Logging Wrapper** (`js-comp-wrap-068`)
  - **Memoizing Wrapper** (`js-comp2-101`)
### Interfaces & Contracts
- Validate a stable shape before trusting caller data.
  - **User Contract Guard** (`js-comp-contract-069`)
  - **Order Contract Validator** (`js-comp2-102`)
### State Management
- Own mutable state behind get/set and notify listeners.
  - **Mini Store** (`js-comp-store-070`)
  - **Reducer Store With Unsubscribe** (`js-comp2-103`)
### Data Flow
- Transform values left-to-right through a pipeline of functions.
  - **Left-to-Right Pipeline** (`js-comp-pipeline-071`)
### Service Layers
- Orchestrate workflows above a repository without owning storage details.
  - **User Service Register** (`js-comp-service-072`)
### Failure Design
- Retry a flaky operation a bounded number of times.
  - **Bounded Retry** (`js-comp-retry-073`)
  - **Async Fallback Chain** (`js-comp2-104`)

## 19. Software Composition III

Finish the senior composition arc with dependency injection, declarative manifests, refactoring, decomposition, plugin hosts, and safe handlers.

Source: [`content/javascript/learn/sections/software-composition-iii.yaml`](../content/javascript/learn/sections/software-composition-iii.yaml)

### Dependency Direction
- Inject collaborators so domain code does not hardcode infrastructure.
  - **Injected Pricing** (`js-comp-deps-074`)
  - **Injected Transport Notifier** (`js-comp3-101`)
### Declarative Architecture
- Drive behavior from a manifest and handler registry.
  - **Manifest Runner** (`js-comp-manifest-075`)
  - **Declarative Route Matcher** (`js-comp3-102`)
### Refactoring
- Replace nested conditionals with clear early returns.
  - **Guard Clause Grade** (`js-comp-refactor-076`)
  - **Table-Driven Shipping Rate** (`js-comp3-103`)
### System Decomposition
- Split a monolith workflow into parse, validate, and total steps.
  - **Order Pipeline Pieces** (`js-comp-decomp-077`)
### Evolutionary Extension Points
- Register plugins that extend a host without editing its core loop.
  - **Plugin Host** (`js-comp-plugins-078`)
### Production Readiness
- Convert thrown failures into safe result objects.
  - **Safe Handler** (`js-comp-safe-079`)
  - **Safe Async Handler** (`js-comp3-104`)

## 20. Testing Fundamentals

Practice assertions, mock call recording, and injectable test seams without a framework dependency.

Source: [`content/javascript/learn/sections/testing-fundamentals.yaml`](../content/javascript/learn/sections/testing-fundamentals.yaml)

### Assertions
- Compare expected and actual values with a tiny assert helper.
  - **Assert Equal** (`js-test-assert-080`)
  - **Assert Deep Equal** (`js-test-assert-deep-081`)
  - **Assert Close** (`js-test-101`)
  - **Assert Throws** (`js-test-102`)
### Mock Functions
- Record how a collaborator was called during a test.
  - **Call Recorder** (`js-test-mock-082`)
  - **Stub Return Values** (`js-test-103`)
### Test Seams
- Inject collaborators so behavior can be tested without hardcoding.
  - **Injectable Greeter** (`js-test-seam-083`)
  - **Injectable Random Picker** (`js-test-104`)
### Test Runner
- Run a list of named test functions and tally passes and failures.
  - **Run Tests** (`js-project-test-runner-003`)
  - **Collect Failure Names** (`js-test-105`)

## 21. Web & HTTP

Learn HTTP method vocabulary, status classes, query parsing, and tiny REST route matching without live network calls.

Source: [`content/javascript/learn/sections/web-and-http.yaml`](../content/javascript/learn/sections/web-and-http.yaml)

### HTTP Methods
- Classify common verbs by intent.
  - **Method Intent** (`js-http-method-084`)
  - **Safe HTTP Methods** (`js-http-101`)
### Status Codes
- Recognize success, client error, and server error classes.
  - **Status Class** (`js-http-status-085`)
  - **Retryable Status Codes** (`js-http-102`)
  - **Build Response Object** (`js-http-103`)
### Query Strings
- Parse simple key=value pairs into an object.
  - **Parse Query** (`js-http-query-086`)
  - **Build Query String** (`js-http-104`)
### REST Routing
- Match method + path against a tiny route table.
  - **Match Route** (`js-http-route-087`)
  - **Extract Path Parameter** (`js-http-105`)
  - **Allowed Methods for Path** (`js-http-106`)

## 22. Databases & Data

Practice normalization, key-value persistence abstractions, filter-style selects, and simple joins in plain JavaScript.

Source: [`content/javascript/learn/sections/databases-and-data.yaml`](../content/javascript/learn/sections/databases-and-data.yaml)

### Data Normalization
- Flatten nested records into row-shaped data.
  - **Normalize Orders** (`js-data-normalize-088`)
  - **Index Records by ID** (`js-db-101`)
  - **Group Rows by Key** (`js-db-102`)
### Key-Value Stores
- Hide storage behind get/set on a Map-backed store.
  - **Mini KV Store** (`js-data-kv-089`)
  - **KV Store Delete and Count** (`js-db-103`)
### Select Basics
- Filter rows like a simple WHERE clause.
  - **Select Where** (`js-data-select-090`)
  - **Project Columns (SELECT)** (`js-db-104`)
  - **Summarize by Category** (`js-db-105`)
### Data Joins
- Combine related rows by a shared id.
  - **Inner Join By Id** (`js-data-join-091`)
  - **Left Join with Default Role** (`js-db-106`)

## 23. Performance & Complexity

Practice complexity labels, single-pass work reduction, memoization, and batching updates instead of repeating the same work.

Source: [`content/javascript/learn/sections/performance-and-complexity.yaml`](../content/javascript/learn/sections/performance-and-complexity.yaml)

### Complexity Basics
- Label simple loop shapes with big-O names.
  - **Loop Complexity Label** (`js-perf-complexity-092`)
  - **Rank Complexity Labels** (`js-perf-101`)
### Work Reduction
- Deduplicate in one pass with a Set instead of nested scans.
  - **Unique In One Pass** (`js-perf-dedupe-093`)
  - **Common Items With Set** (`js-perf-102`)
  - **Index By ID Once** (`js-perf-103`)
### Memoization
- Cache expensive pure results by argument.
  - **Memoize By Argument** (`js-perf-memo-094`)
  - **Memoize Two Arguments** (`js-perf-104`)
### Batch Updates
- Apply many patch ops once instead of rewriting on every change.
  - **Apply Patches Once** (`js-perf-batch-095`)
  - **Coalesce Counter Deltas** (`js-perf-105`)
### Expiring Cache
- Cache values for a time-to-live window with an injectable clock.
  - **TTL Cache** (`js-project-cache-ttl-004`)

## 24. Modern JS & Real-World Bugfixing

Practice defensive object access against production TypeErrors. Beginner array indexing lives earlier in Collections; array higher-order methods are taught there too.

Source: [`content/javascript/learn/sections/modern-js-situational.yaml`](../content/javascript/learn/sections/modern-js-situational.yaml)

### Defensive Object Formatting
- Fix production TypeErrors when accessing nested user properties.
  - **Fix Production TypeError** (`js-defensive-user-lookup-002`)
  - **Preserve Zero With Nullish Coalescing** (`js-modern-situational-101`)
  - **Safe Nested Array Access** (`js-modern-situational-102`)
### Destructuring & Immutable Spread
- Use destructuring defaults, rest properties, and spread to write safe, immutable helpers.
  - **Destructuring With Defaults** (`js-modern-situational-103`)
  - **Strip Internal Fields With Rest** (`js-modern-situational-104`)
### Map, Set & Object Entries
- Leverage Map, Set, template literals, and Object.entries/fromEntries in real-world helpers.
  - **Map Lookup With Fallback** (`js-modern-situational-105`)
  - **Deduplicate Tags With Set** (`js-modern-situational-106`)
  - **Safe Template Literal Summary** (`js-modern-situational-107`)
  - **Filter Nullish Query Params** (`js-modern-situational-108`)
  - **Fix Array.isArray Production Crash** (`js-modern-situational-109`)
