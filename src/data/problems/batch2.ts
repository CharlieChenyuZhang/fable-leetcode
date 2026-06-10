import type { ProblemSeed } from "../../lib/types";

// ---------------------------------------------------------------------------
// Deterministic generators for the larger test inputs (no randomness, no Date).
// ---------------------------------------------------------------------------

/** [f(0), f(1), ..., f(n - 1)] */
function seq(n: number, f: (i: number) => number): number[] {
  const out: number[] = [];
  for (let i = 0; i < n; i += 1) {
    out.push(f(i));
  }
  return out;
}

/** String of n lowercase letters cycling 'a', 'b', ... with the given period. */
function cycleString(n: number, period: number): string {
  let out = "";
  for (let i = 0; i < n; i += 1) {
    out += String.fromCharCode(97 + (i % period));
  }
  return out;
}

/**
 * Word i for the large Group Anagrams case: a rotation of "abcdef" (rotations
 * are anagrams of each other) plus one trailing letter in 'a'..'d' chosen by
 * i % 4. The trailing letter alone determines the anagram class, so the words
 * split into exactly 4 groups of equal size.
 */
function anagramWord(i: number): string {
  const base = "abcdef";
  const rot = i % base.length;
  return base.slice(rot) + base.slice(0, rot) + String.fromCharCode(97 + (i % 4));
}

/** [anagramWord(0), ..., anagramWord(n - 1)] */
function anagramWords(n: number): string[] {
  const out: string[] = [];
  for (let i = 0; i < n; i += 1) {
    out.push(anagramWord(i));
  }
  return out;
}

/** Anagram class j (0..3) of anagramWords(4 * groupSize): words with i % 4 === j. */
function anagramGroup(j: number, groupSize: number): string[] {
  const out: string[] = [];
  for (let t = 0; t < groupSize; t += 1) {
    out.push(anagramWord(4 * t + j));
  }
  return out;
}

/** 1 appears once, 2 twice, ..., maxValue appears maxValue times (465 elements for 30). */
function frequencyLadder(maxValue: number): number[] {
  const out: number[] = [];
  for (let v = 1; v <= maxValue; v += 1) {
    for (let r = 0; r < v; r += 1) {
      out.push(v);
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Problems
// ---------------------------------------------------------------------------

export const batch2: ProblemSeed[] = [
  {
    slug: "binary-search",
    title: "Binary Search",
    difficulty: "EASY",
    tags: ["Array", "Binary Search"],
    order: 6,
    functionName: "search",
    judgeType: "exact",
    description: [
      "Given an array of integers `nums` which is sorted in ascending order, and an integer `target`, write a function to search for `target` in `nums`. If `target` exists, then return its index. Otherwise, return `-1`.",
      "",
      "You must write an algorithm with `O(log n)` runtime complexity.",
      "",
      "**Example 1:**",
      "",
      "```",
      "Input: nums = [-1,0,3,5,9,12], target = 9",
      "Output: 4",
      "Explanation: 9 exists in nums and its index is 4.",
      "```",
      "",
      "**Example 2:**",
      "",
      "```",
      "Input: nums = [-1,0,3,5,9,12], target = 2",
      "Output: -1",
      "Explanation: 2 does not exist in nums so return -1.",
      "```",
      "",
      "**Example 3:**",
      "",
      "```",
      "Input: nums = [5], target = 5",
      "Output: 0",
      "Explanation: 5 is the only element and is at index 0.",
      "```",
      "",
      "**Constraints:**",
      "",
      "- `1 <= nums.length <= 10^4`",
      "- `-10^4 < nums[i], target < 10^4`",
      "- All the integers in `nums` are **unique**.",
      "- `nums` is sorted in ascending order.",
    ].join("\n"),
    starterCode: {
      javascript: [
        "/**",
        " * @param {number[]} nums",
        " * @param {number} target",
        " * @return {number}",
        " */",
        "function search(nums, target) {",
        "    ",
        "}",
        "",
      ].join("\n"),
      python: [
        "def search(nums, target):",
        '    """',
        "    :type nums: List[int]",
        "    :type target: int",
        "    :rtype: int",
        '    """',
        "    ",
        "",
      ].join("\n"),
    },
    testCases: [
      { input: [[-1, 0, 3, 5, 9, 12], 9], expected: 4, isSample: true },
      { input: [[-1, 0, 3, 5, 9, 12], 2], expected: -1, isSample: true },
      { input: [[5], 5], expected: 0, isSample: true },
      { input: [[5], -5], expected: -1, isSample: false },
      { input: [[1, 3, 5, 7], 0], expected: -1, isSample: false },
      { input: [[1, 3, 5, 7], 10], expected: -1, isSample: false },
      { input: [[2, 4, 6, 8, 10], 2], expected: 0, isSample: false },
      { input: [[2, 4, 6, 8, 10], 10], expected: 4, isSample: false },
      { input: [[-10, -5, -2, 0, 3], -5], expected: 1, isSample: false },
      // 1000 even numbers 0..1998; 1554 sits at index 777.
      { input: [seq(1000, (i) => 2 * i), 1554], expected: 777, isSample: false },
      // Odd target is absent from the all-even array.
      { input: [seq(1000, (i) => 2 * i), 999], expected: -1, isSample: false },
    ],
  },

  {
    slug: "maximum-subarray",
    title: "Maximum Subarray",
    difficulty: "MEDIUM",
    tags: ["Array", "Dynamic Programming", "Divide and Conquer"],
    order: 7,
    functionName: "maxSubArray",
    judgeType: "exact",
    description: [
      "Given an integer array `nums`, find the subarray with the largest sum, and return its sum.",
      "",
      "A **subarray** is a contiguous non-empty sequence of elements within an array.",
      "",
      "**Example 1:**",
      "",
      "```",
      "Input: nums = [-2,1,-3,4,-1,2,1,-5,4]",
      "Output: 6",
      "Explanation: The subarray [4,-1,2,1] has the largest sum 6.",
      "```",
      "",
      "**Example 2:**",
      "",
      "```",
      "Input: nums = [1]",
      "Output: 1",
      "Explanation: The subarray [1] has the largest sum 1.",
      "```",
      "",
      "**Example 3:**",
      "",
      "```",
      "Input: nums = [5,4,-1,7,8]",
      "Output: 23",
      "Explanation: The subarray [5,4,-1,7,8] has the largest sum 23.",
      "```",
      "",
      "**Constraints:**",
      "",
      "- `1 <= nums.length <= 10^4`",
      "- `-10^4 <= nums[i] <= 10^4`",
    ].join("\n"),
    starterCode: {
      javascript: [
        "/**",
        " * @param {number[]} nums",
        " * @return {number}",
        " */",
        "function maxSubArray(nums) {",
        "    ",
        "}",
        "",
      ].join("\n"),
      python: [
        "def maxSubArray(nums):",
        '    """',
        "    :type nums: List[int]",
        "    :rtype: int",
        '    """',
        "    ",
        "",
      ].join("\n"),
    },
    testCases: [
      { input: [[-2, 1, -3, 4, -1, 2, 1, -5, 4]], expected: 6, isSample: true },
      { input: [[1]], expected: 1, isSample: true },
      { input: [[5, 4, -1, 7, 8]], expected: 23, isSample: true },
      { input: [[-1]], expected: -1, isSample: false },
      // All negative: the answer is the largest single element.
      { input: [[-3, -2, -5, -1]], expected: -1, isSample: false },
      { input: [[-2, -1]], expected: -1, isSample: false },
      { input: [[8, -19, 5, -4, 20]], expected: 21, isSample: false },
      { input: [[1, 2, 3, 4]], expected: 10, isSample: false },
      { input: [[2, -1, 2, 3, -9]], expected: 6, isSample: false },
      { input: [[0, -3, 1, 1]], expected: 2, isSample: false },
      // 800 values cycling (7i mod 23) - 11, i.e. -11..11 summing to 0 per period.
      { input: [seq(800, (i) => ((i * 7) % 23) - 11)], expected: 21, isSample: false },
    ],
  },

  {
    slug: "group-anagrams",
    title: "Group Anagrams",
    difficulty: "MEDIUM",
    tags: ["Array", "Hash Table", "String", "Sorting"],
    order: 8,
    functionName: "groupAnagrams",
    judgeType: "unordered",
    description: [
      "Given an array of strings `strs`, group the **anagrams** together. You can return the answer in **any order**.",
      "",
      "An **anagram** is a word or phrase formed by rearranging the letters of a different word or phrase, using all the original letters exactly once.",
      "",
      "**Example 1:**",
      "",
      "```",
      'Input: strs = ["eat","tea","tan","ate","nat","bat"]',
      'Output: [["bat"],["nat","tan"],["ate","eat","tea"]]',
      'Explanation: There is no string in strs that can be rearranged to form "bat"; "nat" and "tan" are anagrams; "ate", "eat" and "tea" are anagrams.',
      "```",
      "",
      "**Example 2:**",
      "",
      "```",
      'Input: strs = [""]',
      'Output: [[""]]',
      "```",
      "",
      "**Example 3:**",
      "",
      "```",
      'Input: strs = ["a"]',
      'Output: [["a"]]',
      "```",
      "",
      "**Constraints:**",
      "",
      "- `1 <= strs.length <= 10^4`",
      "- `0 <= strs[i].length <= 100`",
      "- `strs[i]` consists of lowercase English letters.",
    ].join("\n"),
    starterCode: {
      javascript: [
        "/**",
        " * @param {string[]} strs",
        " * @return {string[][]}",
        " */",
        "function groupAnagrams(strs) {",
        "    ",
        "}",
        "",
      ].join("\n"),
      python: [
        "def groupAnagrams(strs):",
        '    """',
        "    :type strs: List[str]",
        "    :rtype: List[List[str]]",
        '    """',
        "    ",
        "",
      ].join("\n"),
    },
    testCases: [
      {
        input: [["eat", "tea", "tan", "ate", "nat", "bat"]],
        expected: [["bat"], ["nat", "tan"], ["ate", "eat", "tea"]],
        isSample: true,
      },
      { input: [[""]], expected: [[""]], isSample: true },
      { input: [["a"]], expected: [["a"]], isSample: true },
      // Duplicate words stay together in one group.
      {
        input: [["abc", "bca", "cab", "xyz", "zyx", "abc"]],
        expected: [["abc", "bca", "cab", "abc"], ["xyz", "zyx"]],
        isSample: false,
      },
      {
        input: [["", "", "a"]],
        expected: [["", ""], ["a"]],
        isSample: false,
      },
      // Same letters, different counts: "ab" vs "abb" vs "aab" are all distinct classes.
      {
        input: [["ab", "ba", "abb", "bab", "bba", "aab"]],
        expected: [["ab", "ba"], ["abb", "bab", "bba"], ["aab"]],
        isSample: false,
      },
      {
        input: [["listen", "silent", "enlist", "google", "gooegl"]],
        expected: [["listen", "silent", "enlist"], ["google", "gooegl"]],
        isSample: false,
      },
      {
        input: [["a", "b", "c"]],
        expected: [["a"], ["b"], ["c"]],
        isSample: false,
      },
      {
        input: [["cab", "bca", "foo", "oof", "ofo", "cat"]],
        expected: [["cab", "bca"], ["foo", "oof", "ofo"], ["cat"]],
        isSample: false,
      },
      // 600 generated 7-letter words that split into exactly 4 groups of 150.
      {
        input: [anagramWords(600)],
        expected: [
          anagramGroup(0, 150),
          anagramGroup(1, 150),
          anagramGroup(2, 150),
          anagramGroup(3, 150),
        ],
        isSample: false,
      },
    ],
  },

  {
    slug: "top-k-frequent-elements",
    title: "Top K Frequent Elements",
    difficulty: "MEDIUM",
    tags: ["Array", "Hash Table", "Heap (Priority Queue)", "Sorting"],
    order: 9,
    functionName: "topKFrequent",
    judgeType: "unordered",
    description: [
      "Given an integer array `nums` and an integer `k`, return the `k` most frequent elements. You may return the answer in **any order**.",
      "",
      "**Example 1:**",
      "",
      "```",
      "Input: nums = [1,1,1,2,2,3], k = 2",
      "Output: [1,2]",
      "Explanation: 1 appears 3 times and 2 appears twice; they are the two most frequent elements.",
      "```",
      "",
      "**Example 2:**",
      "",
      "```",
      "Input: nums = [1], k = 1",
      "Output: [1]",
      "```",
      "",
      "**Example 3:**",
      "",
      "```",
      "Input: nums = [4,4,4,6,6,1], k = 1",
      "Output: [4]",
      "Explanation: 4 appears 3 times, more often than any other element.",
      "```",
      "",
      "**Constraints:**",
      "",
      "- `1 <= nums.length <= 10^4`",
      "- `-10^4 <= nums[i] <= 10^4`",
      "- `k` is in the range `[1, the number of unique elements in the array]`.",
      "- It is **guaranteed** that the answer is unique.",
    ].join("\n"),
    starterCode: {
      javascript: [
        "/**",
        " * @param {number[]} nums",
        " * @param {number} k",
        " * @return {number[]}",
        " */",
        "function topKFrequent(nums, k) {",
        "    ",
        "}",
        "",
      ].join("\n"),
      python: [
        "def topKFrequent(nums, k):",
        '    """',
        "    :type nums: List[int]",
        "    :type k: int",
        "    :rtype: List[int]",
        '    """',
        "    ",
        "",
      ].join("\n"),
    },
    testCases: [
      { input: [[1, 1, 1, 2, 2, 3], 2], expected: [1, 2], isSample: true },
      { input: [[1], 1], expected: [1], isSample: true },
      { input: [[4, 4, 4, 6, 6, 1], 1], expected: [4], isSample: true },
      // k equals the number of distinct elements: every element is in the answer.
      { input: [[5, 7, 7, 9, 9, 9], 3], expected: [5, 7, 9], isSample: false },
      { input: [[-1, -1, 2, 2, 2, 3], 2], expected: [2, -1], isSample: false },
      { input: [[0, 0, 0, 0], 1], expected: [0], isSample: false },
      { input: [[3, 0, 1, 0], 1], expected: [0], isSample: false },
      { input: [[1, 2, 2, 3, 3, 3, 4, 4, 4, 4], 2], expected: [4, 3], isSample: false },
      { input: [[1, 2, 2, 3, 3, 3, 4, 4, 4, 4], 3], expected: [4, 3, 2], isSample: false },
      // 465 elements where value v appears exactly v times — all frequencies distinct.
      {
        input: [frequencyLadder(30), 6],
        expected: [30, 29, 28, 27, 26, 25],
        isSample: false,
      },
    ],
  },

  {
    slug: "longest-substring-without-repeating-characters",
    title: "Longest Substring Without Repeating Characters",
    difficulty: "MEDIUM",
    tags: ["Hash Table", "String", "Sliding Window"],
    order: 10,
    functionName: "lengthOfLongestSubstring",
    judgeType: "exact",
    description: [
      "Given a string `s`, find the length of the **longest substring** without duplicate characters.",
      "",
      "A **substring** is a contiguous non-empty sequence of characters within a string.",
      "",
      "**Example 1:**",
      "",
      "```",
      'Input: s = "abcabcbb"',
      "Output: 3",
      'Explanation: The answer is "abc", with the length of 3.',
      "```",
      "",
      "**Example 2:**",
      "",
      "```",
      'Input: s = "bbbbb"',
      "Output: 1",
      'Explanation: The answer is "b", with the length of 1.',
      "```",
      "",
      "**Example 3:**",
      "",
      "```",
      'Input: s = "pwwkew"',
      "Output: 3",
      'Explanation: The answer is "wke", with the length of 3. Notice that "pwke" is a subsequence and not a substring.',
      "```",
      "",
      "**Constraints:**",
      "",
      "- `0 <= s.length <= 10^4`",
      "- `s` consists of English letters, digits, symbols and spaces.",
    ].join("\n"),
    starterCode: {
      javascript: [
        "/**",
        " * @param {string} s",
        " * @return {number}",
        " */",
        "function lengthOfLongestSubstring(s) {",
        "    ",
        "}",
        "",
      ].join("\n"),
      python: [
        "def lengthOfLongestSubstring(s):",
        '    """',
        "    :type s: str",
        "    :rtype: int",
        '    """',
        "    ",
        "",
      ].join("\n"),
    },
    testCases: [
      { input: ["abcabcbb"], expected: 3, isSample: true },
      { input: ["bbbbb"], expected: 1, isSample: true },
      { input: ["pwwkew"], expected: 3, isSample: true },
      { input: [""], expected: 0, isSample: false },
      { input: [" "], expected: 1, isSample: false },
      { input: ["au"], expected: 2, isSample: false },
      { input: ["dvdf"], expected: 3, isSample: false },
      { input: ["abba"], expected: 2, isSample: false },
      { input: ["tmmzuxt"], expected: 5, isSample: false },
      { input: ["aab"], expected: 2, isSample: false },
      // 1000 characters cycling through 'a'..'z'; the best window is one full period.
      { input: [cycleString(1000, 26)], expected: 26, isSample: false },
    ],
  },
];
