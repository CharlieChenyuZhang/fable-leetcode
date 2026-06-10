import type { ProblemSeed } from "../../lib/types";

// ---------------------------------------------------------------------------
// Deterministic helpers for generating the larger hidden test inputs.
// No randomness, no Date — every value below is a pure function of its index.
// ---------------------------------------------------------------------------

/** Build an array of length `n` whose i-th element is `f(i)`. */
function buildArray(n: number, f: (i: number) => number): number[] {
  const out: number[] = [];
  for (let i = 0; i < n; i++) out.push(f(i));
  return out;
}

/** Build a string of length `n` cycling through the lowercase alphabet. */
function cyclicLetters(n: number): string {
  const alphabet = "abcdefghijklmnopqrstuvwxyz";
  let out = "";
  for (let i = 0; i < n; i++) out += alphabet[i % 26];
  return out;
}

/** Reverse a string. */
function reverseString(s: string): string {
  return s.split("").reverse().join("");
}

// Large deterministic inputs (computed once, reused below).
const twoSumLargeNums = buildArray(1000, (i) => i); // [0, 1, ..., 999]
const parensLargeNested = "(".repeat(400) + ")".repeat(400); // 800 chars, valid
const parensLargeMixed = "([{}])".repeat(160); // 960 chars, valid
const parensLargeInvalid = "()".repeat(499) + "("; // 999 chars, invalid
const dupLargeDistinct = buildArray(1000, (i) => 2 * i); // all distinct
const dupLargeRepeated = buildArray(1000, (i) => i % 999); // 0 appears twice
const anagramLargeS = cyclicLetters(1000);
const anagramLargeT = reverseString(anagramLargeS); // same multiset → anagram
const anagramLargeFalseS = "ab".repeat(500); // 500 a's, 500 b's
const anagramLargeFalseT = "aa".repeat(500); // 1000 a's
// Falls from 1000 to 501, then rises from 1 to 500 → best profit 500 - 1 = 499.
const stockLargePrices = buildArray(1000, (i) => (i < 500 ? 1000 - i : i - 499));

export const batch1: ProblemSeed[] = [
  // -------------------------------------------------------------------------
  // 1. Two Sum
  // -------------------------------------------------------------------------
  {
    slug: "two-sum",
    title: "Two Sum",
    difficulty: "EASY",
    tags: ["Array", "Hash Table"],
    order: 1,
    functionName: "twoSum",
    judgeType: "exact",
    description: `Given an array of integers \`nums\` and an integer \`target\`, return *the indices of the two numbers such that they add up to \`target\`*.

You may assume that each input has **exactly one solution**, and you may not use the same element twice.

Return the indices as an array \`[i, j]\` with \`i < j\` (the smaller index first).

**Example 1:**

\`\`\`
Input: nums = [2,7,11,15], target = 9
Output: [0,1]
Explanation: Because nums[0] + nums[1] == 9, we return [0, 1].
\`\`\`

**Example 2:**

\`\`\`
Input: nums = [3,2,4], target = 6
Output: [1,2]
Explanation: Because nums[1] + nums[2] == 6, we return [1, 2].
\`\`\`

**Example 3:**

\`\`\`
Input: nums = [3,3], target = 6
Output: [0,1]
\`\`\`

**Constraints:**

- \`2 <= nums.length <= 10^4\`
- \`-10^6 <= nums[i] <= 10^6\`
- \`-10^6 <= target <= 10^6\`
- **Only one valid answer exists.**`,
    starterCode: {
      javascript: `/**
 * @param {number[]} nums
 * @param {number} target
 * @return {number[]}
 */
function twoSum(nums, target) {

}`,
      python: `def twoSum(nums, target):
    """
    :type nums: List[int]
    :type target: int
    :rtype: List[int]
    """
    `,
    },
    testCases: [
      { input: [[2, 7, 11, 15], 9], expected: [0, 1], isSample: true },
      { input: [[3, 2, 4], 6], expected: [1, 2], isSample: true },
      { input: [[3, 3], 6], expected: [0, 1], isSample: true },
      { input: [[-1, -2, -3, -4, -5], -8], expected: [2, 4], isSample: false },
      { input: [[0, 4, 3, 0], 0], expected: [0, 3], isSample: false },
      { input: [[2, 5, 5, 11], 10], expected: [1, 2], isSample: false },
      { input: [[-3, 4, 3, 90], 0], expected: [0, 2], isSample: false },
      {
        input: [[1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 19],
        expected: [8, 9],
        isSample: false,
      },
      { input: [[5, 75, 25], 100], expected: [1, 2], isSample: false },
      { input: [twoSumLargeNums, 1997], expected: [998, 999], isSample: false },
    ],
  },

  // -------------------------------------------------------------------------
  // 2. Valid Parentheses
  // -------------------------------------------------------------------------
  {
    slug: "valid-parentheses",
    title: "Valid Parentheses",
    difficulty: "EASY",
    tags: ["String", "Stack"],
    order: 2,
    functionName: "isValid",
    judgeType: "exact",
    description: `Given a string \`s\` containing just the characters \`'('\`, \`')'\`, \`'{'\`, \`'}'\`, \`'['\` and \`']'\`, determine if the input string is valid.

An input string is valid if:

1. Open brackets must be closed by the same type of brackets.
2. Open brackets must be closed in the correct order.
3. Every close bracket has a corresponding open bracket of the same type.

**Example 1:**

\`\`\`
Input: s = "()"
Output: true
\`\`\`

**Example 2:**

\`\`\`
Input: s = "()[]{}"
Output: true
\`\`\`

**Example 3:**

\`\`\`
Input: s = "(]"
Output: false
Explanation: The opening '(' is closed by ']', which is the wrong bracket type.
\`\`\`

**Constraints:**

- \`1 <= s.length <= 10^4\`
- \`s\` consists of the characters \`'()[]{}'\` only.`,
    starterCode: {
      javascript: `/**
 * @param {string} s
 * @return {boolean}
 */
function isValid(s) {

}`,
      python: `def isValid(s):
    """
    :type s: str
    :rtype: bool
    """
    `,
    },
    testCases: [
      { input: ["()"], expected: true, isSample: true },
      { input: ["()[]{}"], expected: true, isSample: true },
      { input: ["(]"], expected: false, isSample: true },
      { input: ["([)]"], expected: false, isSample: false },
      { input: ["{[]}"], expected: true, isSample: false },
      { input: ["("], expected: false, isSample: false },
      { input: ["]"], expected: false, isSample: false },
      { input: ["(())((()())())"], expected: true, isSample: false },
      { input: [parensLargeNested], expected: true, isSample: false },
      { input: [parensLargeMixed], expected: true, isSample: false },
      { input: [parensLargeInvalid], expected: false, isSample: false },
    ],
  },

  // -------------------------------------------------------------------------
  // 3. Contains Duplicate
  // -------------------------------------------------------------------------
  {
    slug: "contains-duplicate",
    title: "Contains Duplicate",
    difficulty: "EASY",
    tags: ["Array", "Hash Table", "Sorting"],
    order: 3,
    functionName: "containsDuplicate",
    judgeType: "exact",
    description: `Given an integer array \`nums\`, return \`true\` if any value appears **at least twice** in the array, and return \`false\` if every element is distinct.

**Example 1:**

\`\`\`
Input: nums = [1,2,3,1]
Output: true
Explanation: The value 1 appears at indices 0 and 3.
\`\`\`

**Example 2:**

\`\`\`
Input: nums = [1,2,3,4]
Output: false
Explanation: All elements are distinct.
\`\`\`

**Example 3:**

\`\`\`
Input: nums = [1,1,1,3,3,4,3,2,4,2]
Output: true
\`\`\`

**Constraints:**

- \`1 <= nums.length <= 10^4\`
- \`-10^6 <= nums[i] <= 10^6\``,
    starterCode: {
      javascript: `/**
 * @param {number[]} nums
 * @return {boolean}
 */
function containsDuplicate(nums) {

}`,
      python: `def containsDuplicate(nums):
    """
    :type nums: List[int]
    :rtype: bool
    """
    `,
    },
    testCases: [
      { input: [[1, 2, 3, 1]], expected: true, isSample: true },
      { input: [[1, 2, 3, 4]], expected: false, isSample: true },
      {
        input: [[1, 1, 1, 3, 3, 4, 3, 2, 4, 2]],
        expected: true,
        isSample: true,
      },
      { input: [[1]], expected: false, isSample: false },
      { input: [[0, 0]], expected: true, isSample: false },
      { input: [[-1, -2, -3, -1]], expected: true, isSample: false },
      {
        input: [[1000000, -1000000, 0, 999999]],
        expected: false,
        isSample: false,
      },
      { input: [[2, 14, 18, 22, 22]], expected: true, isSample: false },
      { input: [dupLargeDistinct], expected: false, isSample: false },
      { input: [dupLargeRepeated], expected: true, isSample: false },
    ],
  },

  // -------------------------------------------------------------------------
  // 4. Valid Anagram
  // -------------------------------------------------------------------------
  {
    slug: "valid-anagram",
    title: "Valid Anagram",
    difficulty: "EASY",
    tags: ["Hash Table", "String", "Sorting"],
    order: 4,
    functionName: "isAnagram",
    judgeType: "exact",
    description: `Given two strings \`s\` and \`t\`, return \`true\` if \`t\` is an **anagram** of \`s\`, and \`false\` otherwise.

An **anagram** is a word or phrase formed by rearranging the letters of a different word or phrase, using all the original letters exactly once.

**Example 1:**

\`\`\`
Input: s = "anagram", t = "nagaram"
Output: true
\`\`\`

**Example 2:**

\`\`\`
Input: s = "rat", t = "car"
Output: false
\`\`\`

**Example 3:**

\`\`\`
Input: s = "aacc", t = "ccac"
Output: false
Explanation: "aacc" has two 'a's and two 'c's, but "ccac" has one 'a' and three 'c's.
\`\`\`

**Constraints:**

- \`1 <= s.length, t.length <= 10^4\`
- \`s\` and \`t\` consist of lowercase English letters.`,
    starterCode: {
      javascript: `/**
 * @param {string} s
 * @param {string} t
 * @return {boolean}
 */
function isAnagram(s, t) {

}`,
      python: `def isAnagram(s, t):
    """
    :type s: str
    :type t: str
    :rtype: bool
    """
    `,
    },
    testCases: [
      { input: ["anagram", "nagaram"], expected: true, isSample: true },
      { input: ["rat", "car"], expected: false, isSample: true },
      { input: ["aacc", "ccac"], expected: false, isSample: true },
      { input: ["a", "ab"], expected: false, isSample: false },
      { input: ["ab", "a"], expected: false, isSample: false },
      { input: ["a", "a"], expected: true, isSample: false },
      { input: ["xy", "yx"], expected: true, isSample: false },
      { input: ["aabbcc", "abcabc"], expected: true, isSample: false },
      { input: [anagramLargeS, anagramLargeT], expected: true, isSample: false },
      {
        input: [anagramLargeFalseS, anagramLargeFalseT],
        expected: false,
        isSample: false,
      },
    ],
  },

  // -------------------------------------------------------------------------
  // 5. Best Time to Buy and Sell Stock
  // -------------------------------------------------------------------------
  {
    slug: "best-time-to-buy-and-sell-stock",
    title: "Best Time to Buy and Sell Stock",
    difficulty: "EASY",
    tags: ["Array", "Dynamic Programming"],
    order: 5,
    functionName: "maxProfit",
    judgeType: "exact",
    description: `You are given an array \`prices\` where \`prices[i]\` is the price of a given stock on the \`i\`-th day.

You want to maximize your profit by choosing a **single day** to buy one stock and choosing a **different day in the future** to sell that stock.

Return *the maximum profit you can achieve from this transaction*. If you cannot achieve any profit, return \`0\`.

**Example 1:**

\`\`\`
Input: prices = [7,1,5,3,6,4]
Output: 5
Explanation: Buy on day 1 (price = 1) and sell on day 4 (price = 6), profit = 6 - 1 = 5.
Note that buying on day 1 and selling on day 0 is not allowed because you must buy before you sell.
\`\`\`

**Example 2:**

\`\`\`
Input: prices = [7,6,4,3,1]
Output: 0
Explanation: In this case, no transaction is done and the max profit = 0.
\`\`\`

**Example 3:**

\`\`\`
Input: prices = [2,4,1]
Output: 2
Explanation: Buy on day 0 (price = 2) and sell on day 1 (price = 4), profit = 4 - 2 = 2.
\`\`\`

**Constraints:**

- \`1 <= prices.length <= 10^4\`
- \`0 <= prices[i] <= 10^4\``,
    starterCode: {
      javascript: `/**
 * @param {number[]} prices
 * @return {number}
 */
function maxProfit(prices) {

}`,
      python: `def maxProfit(prices):
    """
    :type prices: List[int]
    :rtype: int
    """
    `,
    },
    testCases: [
      { input: [[7, 1, 5, 3, 6, 4]], expected: 5, isSample: true },
      { input: [[7, 6, 4, 3, 1]], expected: 0, isSample: true },
      { input: [[2, 4, 1]], expected: 2, isSample: true },
      { input: [[1]], expected: 0, isSample: false },
      { input: [[1, 2]], expected: 1, isSample: false },
      { input: [[2, 1]], expected: 0, isSample: false },
      { input: [[3, 3, 3, 3]], expected: 0, isSample: false },
      { input: [[2, 10, 1, 3]], expected: 8, isSample: false },
      {
        input: [[1, 2, 3, 4, 5, 6, 7, 8, 9, 10]],
        expected: 9,
        isSample: false,
      },
      { input: [[0, 10000]], expected: 10000, isSample: false },
      { input: [stockLargePrices], expected: 499, isSample: false },
    ],
  },
];
