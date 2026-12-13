require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const PrepItem = require('../models/PrepItem');

const toSlug = (str) =>
  String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90);

const lc = (slug) => `https://leetcode.com/problems/${slug}/`;

// Complete 99 Subpatterns (1 - 99) across all 16 Thita.ai families
const PATTERN_SECTIONS = [
  {
    family: 'Two Pointer Patterns',
    patterns: [
      {
        num: 1,
        name: 'Converging',
        problems: [
          ['Squares of a Sorted Array', 'Easy', lc('squares-of-a-sorted-array')],
          ['3Sum', 'Medium', lc('3sum')],
          ['Container With Most Water', 'Medium', lc('container-with-most-water')],
          ['Two Sum II - Input Array Is Sorted', 'Medium', lc('two-sum-ii-input-array-is-sorted')],
          ['4Sum', 'Medium', lc('4sum')],
          ['3Sum Closest', 'Medium', lc('3sum-closest')],
          ['Boats to Save People', 'Medium', lc('boats-to-save-people')],
          ['3Sum Smaller', 'Medium', lc('3sum-smaller')]
        ]
      },
      {
        num: 2,
        name: 'String Reversal',
        problems: [
          ['Reverse String', 'Easy', lc('reverse-string')],
          ['Reverse String II', 'Easy', lc('reverse-string-ii')],
          ['Reverse Vowels of a String', 'Easy', lc('reverse-vowels-of-a-string')],
          ['Reverse Words in a String', 'Medium', lc('reverse-words-in-a-string')],
          ['Reverse Integer', 'Medium', lc('reverse-integer')]
        ]
      },
      {
        num: 3,
        name: 'In-place Array Modification',
        problems: [
          ['Remove Element', 'Easy', lc('remove-element')],
          ['Remove Duplicates from Sorted Array', 'Easy', lc('remove-duplicates-from-sorted-array')],
          ['Move Zeroes', 'Easy', lc('move-zeroes')],
          ['Sort Array By Parity', 'Easy', lc('sort-array-by-parity')],
          ['Intersection of Two Arrays', 'Easy', lc('intersection-of-two-arrays')],
          ['Merge Strings Alternately', 'Easy', lc('merge-strings-alternately')],
          ['Separate Black and White Balls', 'Medium', lc('separate-black-and-white-balls')],
          ['Remove Duplicates from Sorted Array II', 'Medium', lc('remove-duplicates-from-sorted-array-ii')],
          ['Move Pieces to Obtain a String', 'Medium', lc('move-pieces-to-obtain-a-string')],
          ['Sort Colors', 'Medium', lc('sort-colors')],
          ['String Compression', 'Medium', lc('string-compression')],
          ['Trapping Rain Water', 'Hard', lc('trapping-rain-water')]
        ]
      },
      {
        num: 4,
        name: 'Fast and Slow',
        problems: [
          ['Happy Number', 'Easy', lc('happy-number')],
          ['Linked List Cycle', 'Easy', lc('linked-list-cycle')],
          ['Is Subsequence', 'Easy', lc('is-subsequence')],
          ['Find the Duplicate Number', 'Medium', lc('find-the-duplicate-number')]
        ]
      },
      {
        num: 5,
        name: 'Fixed Separation',
        problems: [
          ['Middle of the Linked List', 'Easy', lc('middle-of-the-linked-list')],
          ['Remove Nth Node From End of List', 'Medium', lc('remove-nth-node-from-end-of-list')],
          ['Delete the Middle Node of a Linked List', 'Medium', lc('delete-the-middle-node-of-a-linked-list')]
        ]
      },
      {
        num: 6,
        name: 'String Comparison with Special Characters',
        problems: [
          ['Backspace String Compare', 'Easy', lc('backspace-string-compare')],
          ['Crawler Log Folder', 'Easy', lc('crawler-log-folder')],
          ['Removing Stars From a String', 'Medium', lc('removing-stars-from-a-string')]
        ]
      },
      {
        num: 7,
        name: 'Expanding From Center',
        problems: [
          ['Palindromic Substrings', 'Medium', lc('palindromic-substrings')],
          ['Longest Palindromic Substring', 'Medium', lc('longest-palindromic-substring')]
        ]
      }
    ]
  },
  {
    family: 'Array/Matrix Manipulation Patterns',
    patterns: [
      {
        num: 8,
        name: 'Plus One',
        problems: [
          ['Add Binary', 'Easy', lc('add-binary')],
          ['Plus One', 'Easy', lc('plus-one')],
          ['Add to Array-Form of Integer', 'Easy', lc('add-to-array-form-of-integer')],
          ['Multiply Strings', 'Medium', lc('multiply-strings')]
        ]
      },
      {
        num: 9,
        name: 'Merge Sorted Array',
        problems: [
          ['Squares of a Sorted Array', 'Easy', lc('squares-of-a-sorted-array')],
          ['Merge Sorted Array', 'Easy', lc('merge-sorted-array')]
        ]
      },
      {
        num: 10,
        name: 'In-place Rotation',
        problems: [
          ['Transpose Matrix', 'Easy', lc('transpose-matrix')],
          ['Concatenation of Array', 'Easy', lc('concatenation-of-array')],
          ['Rotate Array', 'Medium', lc('rotate-array')],
          ['Rotate Image', 'Medium', lc('rotate-image')]
        ]
      },
      {
        num: 11,
        name: 'Spiral Traversal',
        problems: [
          ['Spiral Matrix', 'Medium', lc('spiral-matrix')],
          ['Spiral Matrix IV', 'Medium', lc('spiral-matrix-iv')],
          ['Spiral Matrix II', 'Medium', lc('spiral-matrix-ii')],
          ['Spiral Matrix III', 'Medium', lc('spiral-matrix-iii')]
        ]
      },
      {
        num: 12,
        name: 'Set Matrix Zeroes',
        problems: [
          ['Set Matrix Zeroes', 'Medium', lc('set-matrix-zeroes')],
          ['Game of Life', 'Medium', lc('game-of-life')],
          ['Diagonal Traverse', 'Medium', lc('diagonal-traverse')]
        ]
      },
      {
        num: 13,
        name: 'Product Except Self',
        problems: [
          ['Product of Array Except Self', 'Medium', lc('product-of-array-except-self')],
          ['Longest Mountain in Array', 'Medium', lc('longest-mountain-in-array')]
        ]
      },
      {
        num: 14,
        name: 'Hashing - Frequency Map',
        problems: [
          ['Two Sum', 'Easy', lc('two-sum')],
          ['Valid Anagram', 'Easy', lc('valid-anagram')],
          ['Majority Element', 'Easy', lc('majority-element')],
          ['Find the Town Judge', 'Easy', lc('find-the-town-judge')],
          ['Verifying an Alien Dictionary', 'Easy', lc('verifying-an-alien-dictionary')],
          ['Group Anagrams', 'Medium', lc('group-anagrams')],
          ['Top K Frequent Elements', 'Medium', lc('top-k-frequent-elements')],
          ['Sort Characters By Frequency', 'Medium', lc('sort-characters-by-frequency')],
          ['Task Scheduler', 'Medium', lc('task-scheduler')],
          ['Majority Element II', 'Medium', lc('majority-element-ii')],
          ['Subarray Sum Equals K', 'Medium', lc('subarray-sum-equals-k')]
        ]
      },
      {
        num: 15,
        name: 'Hashing - Seen Check',
        problems: [
          ['Happy Number', 'Easy', lc('happy-number')],
          ['Intersection of Two Arrays', 'Easy', lc('intersection-of-two-arrays')],
          ['Contains Duplicate II', 'Easy', lc('contains-duplicate-ii')],
          ['Linked List Cycle', 'Easy', lc('linked-list-cycle')],
          ['Contains Duplicate', 'Easy', lc('contains-duplicate')],
          ['Design HashSet', 'Easy', lc('design-hashset')],
          ['Longest Substring Without Repeating Characters', 'Medium', lc('longest-substring-without-repeating-characters')],
          ['Find the Duplicate Number', 'Medium', lc('find-the-duplicate-number')],
          ['Valid Sudoku', 'Medium', lc('valid-sudoku')],
          ['Longest Consecutive Sequence', 'Medium', lc('longest-consecutive-sequence')]
        ]
      },
      {
        num: 16,
        name: 'Prefix Sum - Subarray and Range Query',
        problems: [
          ['Product of Array Except Self', 'Medium', lc('product-of-array-except-self')],
          ['Minimum Size Subarray Sum', 'Medium', lc('minimum-size-subarray-sum')],
          ['Max Consecutive Ones III', 'Medium', lc('max-consecutive-ones-iii')],
          ['Product of the Last K Numbers', 'Medium', lc('product-of-the-last-k-numbers')],
          ['Frequency of the Most Frequent Element', 'Medium', lc('frequency-of-the-most-frequent-element')],
          ['Range Sum Query 2D - Immutable', 'Medium', lc('range-sum-query-2d-immutable')],
          ['Split Array Largest Sum', 'Hard', lc('split-array-largest-sum')]
        ]
      },
      {
        num: 17,
        name: 'Array - Cyclic Sort',
        problems: [
          ['Missing Number', 'Easy', lc('missing-number')],
          ['Find All Numbers Disappeared in an Array', 'Easy', lc('find-all-numbers-disappeared-in-an-array')],
          ['Find the Duplicate Number', 'Medium', lc('find-the-duplicate-number')],
          ['Find All Duplicates in an Array', 'Medium', lc('find-all-duplicates-in-an-array')],
          ['First Missing Positive', 'Hard', lc('first-missing-positive')]
        ]
      }
    ]
  },
  {
    family: 'Linked List Manipulation Patterns',
    patterns: [
      {
        num: 18,
        name: 'Merge Two Sorted Lists',
        problems: [
          ['Merge Two Sorted Lists', 'Easy', lc('merge-two-sorted-lists')],
          ['Merge k Sorted Lists', 'Hard', lc('merge-k-sorted-lists')]
        ]
      },
      {
        num: 19,
        name: 'In-place Reversal',
        problems: [
          ['Palindrome Linked List', 'Easy', lc('palindrome-linked-list')],
          ['Reverse Linked List', 'Easy', lc('reverse-linked-list')],
          ['Remove Duplicates from Sorted List', 'Easy', lc('remove-duplicates-from-sorted-list')],
          ['Reverse Linked List II', 'Medium', lc('reverse-linked-list-ii')],
          ['Remove Duplicates from Sorted List II', 'Medium', lc('remove-duplicates-from-sorted-list-ii')],
          ['Reverse Nodes in k-Group', 'Hard', lc('reverse-nodes-in-k-group')]
        ]
      },
      {
        num: 20,
        name: 'Intersection Detection',
        problems: [
          ['Intersection of Two Linked Lists', 'Easy', lc('intersection-of-two-linked-lists')],
          ['Minimum Index Sum of Two Lists', 'Easy', lc('minimum-index-sum-of-two-lists')]
        ]
      },
      {
        num: 21,
        name: 'Addition of Numbers',
        problems: [
          ['Plus One Linked List', 'Medium', lc('plus-one-linked-list')],
          ['Add Two Numbers', 'Medium', lc('add-two-numbers')]
        ]
      },
      {
        num: 22,
        name: 'Reordering and Partitioning',
        problems: [
          ['Rotate List', 'Medium', lc('rotate-list')],
          ['Partition List', 'Medium', lc('partition-list')],
          ['Swap Nodes in Pairs', 'Medium', lc('swap-nodes-in-pairs')],
          ['Reorder List', 'Medium', lc('reorder-list')],
          ['Odd Even Linked List', 'Medium', lc('odd-even-linked-list')],
          ['Insert Greatest Common Divisors in Linked List', 'Medium', lc('insert-greatest-common-divisors-in-linked-list')]
        ]
      }
    ]
  },
  {
    family: 'Tree Traversal Patterns (DFS & BFS)',
    patterns: [
      {
        num: 23,
        name: 'Recursive Preorder',
        problems: [
          ['Symmetric Tree', 'Easy', lc('symmetric-tree')],
          ['Binary Tree Paths', 'Easy', lc('binary-tree-paths')],
          ['Same Tree', 'Easy', lc('same-tree')],
          ['Invert Binary Tree', 'Easy', lc('invert-binary-tree')],
          ['Binary Tree Preorder Traversal', 'Easy', lc('binary-tree-preorder-traversal')],
          ['Flatten Binary Tree to Linked List', 'Medium', lc('flatten-binary-tree-to-linked-list')],
          ['Smallest String Starting From Leaf', 'Medium', lc('smallest-string-starting-from-leaf')],
          ['Construct Binary Tree from Preorder and Inorder Traversal', 'Medium', lc('construct-binary-tree-from-preorder-and-inorder-traversal')],
          ['Count Good Nodes in Binary Tree', 'Medium', lc('count-good-nodes-in-binary-tree')],
          ['Insert into a Binary Search Tree', 'Medium', lc('insert-into-a-binary-search-tree')],
          ['Construct Quad Tree', 'Medium', lc('construct-quad-tree')]
        ]
      },
      {
        num: 24,
        name: 'Recursive Inorder',
        problems: [
          ['Binary Tree Inorder Traversal', 'Easy', lc('binary-tree-inorder-traversal')],
          ['Find Mode in Binary Search Tree', 'Easy', lc('find-mode-in-binary-search-tree')],
          ['Minimum Absolute Difference in BST', 'Easy', lc('minimum-absolute-difference-in-bst')],
          ['Kth Smallest Element in a BST', 'Medium', lc('kth-smallest-element-in-a-bst')],
          ['Validate Binary Search Tree', 'Medium', lc('validate-binary-search-tree')],
          ['Binary Search Tree Iterator', 'Medium', lc('binary-search-tree-iterator')],
          ['Delete Node in a BST', 'Medium', lc('delete-node-in-a-bst')]
        ]
      },
      {
        num: 25,
        name: 'Recursive Postorder',
        problems: [
          ['Binary Tree Postorder Traversal', 'Easy', lc('binary-tree-postorder-traversal')],
          ['Diameter of Binary Tree', 'Easy', lc('diameter-of-binary-tree')],
          ['Balanced Binary Tree', 'Easy', lc('balanced-binary-tree')],
          ['Maximum Depth of Binary Tree', 'Easy', lc('maximum-depth-of-binary-tree')],
          ['All Nodes Distance K in Binary Tree', 'Medium', lc('all-nodes-distance-k-in-binary-tree')],
          ['House Robber III', 'Medium', lc('house-robber-iii')],
          ['Delete Nodes And Return Forest', 'Medium', lc('delete-nodes-and-return-forest')],
          ['Find Leaves of Binary Tree', 'Medium', lc('find-leaves-of-binary-tree')],
          ['Delete Leaves With a Given Value', 'Medium', lc('delete-leaves-with-a-given-value')],
          ['Height of Binary Tree After Subtree Removal Queries', 'Hard', lc('height-of-binary-tree-after-subtree-removal-queries')],
          ['Binary Tree Maximum Path Sum', 'Hard', lc('binary-tree-maximum-path-sum')]
        ]
      },
      {
        num: 26,
        name: 'Level Order Traversal',
        problems: [
          ['Binary Tree Right Side View', 'Medium', lc('binary-tree-right-side-view')],
          ['Binary Tree Zigzag Level Order Traversal', 'Medium', lc('binary-tree-zigzag-level-order-traversal')],
          ['Find Largest Value in Each Tree Row', 'Medium', lc('find-largest-value-in-each-tree-row')],
          ['Maximum Level Sum of a Binary Tree', 'Medium', lc('maximum-level-sum-of-a-binary-tree')],
          ['Binary Tree Level Order Traversal', 'Medium', lc('binary-tree-level-order-traversal')]
        ]
      },
      {
        num: 27,
        name: 'Lowest Common Ancestor',
        problems: [
          ['Lowest Common Ancestor of a Binary Tree', 'Medium', lc('lowest-common-ancestor-of-a-binary-tree')],
          ['Lowest Common Ancestor of a Binary Search Tree', 'Medium', lc('lowest-common-ancestor-of-a-binary-search-tree')]
        ]
      },
      {
        num: 28,
        name: 'Serialization and Deserialization',
        problems: [
          ['Subtree of Another Tree', 'Easy', lc('subtree-of-another-tree')],
          ['Find Duplicate Subtrees', 'Medium', lc('find-duplicate-subtrees')],
          ['Serialize and Deserialize Binary Tree', 'Hard', lc('serialize-and-deserialize-binary-tree')]
        ]
      }
    ]
  },
  {
    family: 'Sliding Window Patterns',
    patterns: [
      {
        num: 29,
        name: 'Fixed Size Window',
        problems: [
          ['Calculate Compressed Mean', 'Easy', lc('calculate-compressed-mean')],
          ['Find X-Sum of All K-Long Subarrays I', 'Easy', lc('find-x-sum-of-all-k-long-subarrays-i')],
          ['Maximum Average Subarray I', 'Easy', lc('maximum-average-subarray-i')],
          ['Moving Average from Data Stream', 'Easy', lc('moving-average-from-data-stream')],
          ['Find the Power of K-Size Subarrays I', 'Medium', lc('find-the-power-of-k-size-subarrays-i')]
        ]
      },
      {
        num: 30,
        name: 'Variable Size Window',
        problems: [
          ['Contains Duplicate II', 'Easy', lc('contains-duplicate-ii')],
          ['Find Longest Special Substring That Occurs Thrice I', 'Medium', lc('find-longest-special-substring-that-occurs-thrice-i')],
          ['Longest Subarray of 1\'s After Deleting One Element', 'Medium', lc('longest-subarray-of-1s-after-deleting-one-element')],
          ['Longest Continuous Subarray With Absolute Diff Less Than or Equal to Limit', 'Medium', lc('longest-continuous-subarray-with-absolute-diff-less-than-or-equal-to-limit')],
          ['Maximum Frequency of an Element After Performing Operations I', 'Medium', lc('maximum-frequency-of-an-element-after-performing-operations-i')],
          ['Max Consecutive Ones III', 'Medium', lc('max-consecutive-ones-iii')],
          ['Maximum Good Subarray Sum', 'Medium', lc('maximum-good-subarray-sum')],
          ['Maximum Beauty of an Array After Applying Operation', 'Medium', lc('maximum-beauty-of-an-array-after-applying-operation')],
          ['Continuous Subarrays', 'Medium', lc('continuous-subarrays')],
          ['Maximum Sum of Distinct Subarrays With Length K', 'Medium', lc('maximum-sum-of-distinct-subarrays-with-length-k')],
          ['Minimum Size Subarray Sum', 'Medium', lc('minimum-size-subarray-sum')],
          ['Longest Substring Without Repeating Characters', 'Medium', lc('longest-substring-without-repeating-characters')],
          ['Longest Repeating Character Replacement', 'Medium', lc('longest-repeating-character-replacement')],
          ['Subarray Product Less Than K', 'Medium', lc('subarray-product-less-than-k')],
          ['Take K of Each Character From Left and Right', 'Medium', lc('take-k-of-each-character-from-left-and-right')],
          ['Frequency of the Most Frequent Element', 'Medium', lc('frequency-of-the-most-frequent-element')],
          ['Minimum Operations to Reduce X to Zero', 'Medium', lc('minimum-operations-to-reduce-x-to-zero')],
          ['Fruit Into Baskets', 'Medium', lc('fruit-into-baskets')],
          ['Longest Turbulent Subarray', 'Medium', lc('longest-turbulent-subarray')],
          ['Jump Game VII', 'Medium', lc('jump-game-vii')],
          ['Maximum Frequency of an Element After Performing Operations II', 'Hard', lc('maximum-frequency-of-an-element-after-performing-operations-ii')],
          ['Minimum Window Substring', 'Hard', lc('minimum-window-substring')]
        ]
      },
      {
        num: 31,
        name: 'Character Frequency Matching',
        problems: [
          ['Permutation in String', 'Medium', lc('permutation-in-string')],
          ['Find All Anagrams in a String', 'Medium', lc('find-all-anagrams-in-a-string')]
        ]
      },
      {
        num: 32,
        name: 'Monotonic Queue (Max/Min)',
        problems: [
          ['Jump Game VI', 'Medium', lc('jump-game-vi')],
          ['Shortest Subarray with Sum at Least K', 'Hard', lc('shortest-subarray-with-sum-at-least-k')],
          ['Sliding Window Maximum', 'Hard', lc('sliding-window-maximum')]
        ]
      }
    ]
  },
  {
    family: 'Stack Patterns',
    patterns: [
      {
        num: 33,
        name: 'Valid Parentheses',
        problems: [
          ['Valid Parentheses', 'Easy', lc('valid-parentheses')],
          ['Minimum Add to Make Parentheses Valid', 'Medium', lc('minimum-add-to-make-parentheses-valid')],
          ['Minimum Number of Swaps to Make the String Balanced', 'Medium', lc('minimum-number-of-swaps-to-make-the-string-balanced')],
          ['Minimum Remove to Make Valid Parentheses', 'Medium', lc('minimum-remove-to-make-valid-parentheses')],
          ['Valid Parenthesis String', 'Medium', lc('valid-parenthesis-string')],
          ['Longest Valid Parentheses', 'Hard', lc('longest-valid-parentheses')]
        ]
      },
      {
        num: 34,
        name: 'Min Stack Design',
        problems: [
          ['Online Stock Span', 'Medium', lc('online-stock-span')],
          ['Min Stack', 'Medium', lc('min-stack')]
        ]
      },
      {
        num: 35,
        name: 'Simulation and Backtracking',
        problems: [
          ['Crawler Log Folder', 'Easy', lc('crawler-log-folder')],
          ['Baseball Game', 'Easy', lc('baseball-game')],
          ['Asteroid Collision', 'Medium', lc('asteroid-collision')],
          ['Decode String', 'Medium', lc('decode-string')],
          ['Simplify Path', 'Medium', lc('simplify-path')],
          ['Reconstruct Itinerary', 'Hard', lc('reconstruct-itinerary')]
        ]
      },
      {
        num: 36,
        name: 'Expression Evaluation',
        problems: [
          ['Basic Calculator II', 'Medium', lc('basic-calculator-ii')],
          ['Evaluate Reverse Polish Notation', 'Medium', lc('evaluate-reverse-polish-notation')],
          ['Basic Calculator III', 'Hard', lc('basic-calculator-iii')],
          ['Basic Calculator', 'Hard', lc('basic-calculator')]
        ]
      },
      {
        num: 37,
        name: 'Monotonic Stack',
        problems: [
          ['Final Prices With a Special Discount in a Shop', 'Easy', lc('final-prices-with-a-special-discount-in-a-shop')],
          ['Next Greater Element I', 'Easy', lc('next-greater-element-i')],
          ['Daily Temperatures', 'Medium', lc('daily-temperatures')],
          ['Find the Most Competitive Subsequence', 'Medium', lc('find-the-most-competitive-subsequence')],
          ['Sum of Subarray Minimums', 'Medium', lc('sum-of-subarray-minimums')],
          ['Online Stock Span', 'Medium', lc('online-stock-span')],
          ['Maximum Width Ramp', 'Medium', lc('maximum-width-ramp')],
          ['Next Greater Element II', 'Medium', lc('next-greater-element-ii')],
          ['Remove K Digits', 'Medium', lc('remove-k-digits')],
          ['Car Fleet', 'Medium', lc('car-fleet')]
        ]
      },
      {
        num: 38,
        name: 'Largest Rectangle in Histogram',
        problems: [
          ['Largest Rectangle in Histogram', 'Hard', lc('largest-rectangle-in-histogram')],
          ['Maximal Rectangle', 'Hard', lc('maximal-rectangle')]
        ]
      }
    ]
  },
  {
    family: 'Heap (Priority Queue) Patterns',
    patterns: [
      {
        num: 39,
        name: 'Top K Elements',
        problems: [
          ['Take Gifts From the Richest Pile', 'Easy', lc('take-gifts-from-the-richest-pile')],
          ['Kth Largest Element in a Stream', 'Easy', lc('kth-largest-element-in-a-stream')],
          ['Last Stone Weight', 'Easy', lc('last-stone-weight')],
          ['Relative Ranks', 'Easy', lc('relative-ranks')],
          ['K Closest Points to Origin', 'Medium', lc('k-closest-points-to-origin')],
          ['Kth Largest Element in an Array', 'Medium', lc('kth-largest-element-in-an-array')],
          ['Top K Frequent Elements', 'Medium', lc('top-k-frequent-elements')],
          ['Sort Characters By Frequency', 'Medium', lc('sort-characters-by-frequency')]
        ]
      },
      {
        num: 40,
        name: 'K-way Merge',
        problems: [
          ['Find K Pairs with Smallest Sums', 'Medium', lc('find-k-pairs-with-smallest-sums')],
          ['Kth Smallest Element in a Sorted Matrix', 'Medium', lc('kth-smallest-element-in-a-sorted-matrix')],
          ['Design Twitter', 'Medium', lc('design-twitter')],
          ['Smallest Range Covering Elements from K Lists', 'Hard', lc('smallest-range-covering-elements-from-k-lists')],
          ['Merge k Sorted Lists', 'Hard', lc('merge-k-sorted-lists')]
        ]
      },
      {
        num: 41,
        name: 'Two Heaps for Median',
        problems: [
          ['Finding MK Average', 'Hard', lc('finding-mk-average')],
          ['Find Median from Data Stream', 'Hard', lc('find-median-from-data-stream')]
        ]
      },
      {
        num: 42,
        name: 'Scheduling/Minimum Cost',
        problems: [
          ['Maximum Average Pass Ratio', 'Medium', lc('maximum-average-pass-ratio')],
          ['Meeting Rooms II', 'Medium', lc('meeting-rooms-ii')],
          ['Furthest Building You Can Reach', 'Medium', lc('furthest-building-you-can-reach')],
          ['Reorganize String', 'Medium', lc('reorganize-string')],
          ['Single-Threaded CPU', 'Medium', lc('single-threaded-cpu')],
          ['The Number of the Smallest Unoccupied Chair', 'Medium', lc('the-number-of-the-smallest-unoccupied-chair')],
          ['Longest Happy String', 'Medium', lc('longest-happy-string')],
          ['Minimum Cost to Hire K Workers', 'Hard', lc('minimum-cost-to-hire-k-workers')],
          ['Meeting Rooms III', 'Hard', lc('meeting-rooms-iii')],
          ['Minimum Interval to Include Each Query', 'Hard', lc('minimum-interval-to-include-each-query')],
          ['IPO', 'Hard', lc('ipo')]
        ]
      }
    ]
  },
  {
    family: 'Binary Search Patterns',
    patterns: [
      {
        num: 43,
        name: 'Sorted Array Search',
        problems: [
          ['Search Insert Position', 'Easy', lc('search-insert-position')],
          ['First Bad Version', 'Easy', lc('first-bad-version')],
          ['Binary Search', 'Easy', lc('binary-search')],
          ['Kth Missing Positive Number', 'Easy', lc('kth-missing-positive-number')],
          ['Guess Number Higher or Lower', 'Easy', lc('guess-number-higher-or-lower')],
          ['Sqrt(x)', 'Easy', lc('sqrtx')],
          ['Single Element in a Sorted Array', 'Medium', lc('single-element-in-a-sorted-array')],
          ['Search a 2D Matrix', 'Medium', lc('search-a-2d-matrix')]
        ]
      },
      {
        num: 44,
        name: 'First/Last Occurrence',
        problems: [
          ['Find First and Last Position of Element in Sorted Array', 'Medium', lc('find-first-and-last-position-of-element-in-sorted-array')],
          ['Find K Closest Elements', 'Medium', lc('find-k-closest-elements')]
        ]
      },
      {
        num: 45,
        name: 'Rotated Array Min/Max',
        problems: [
          ['Peak Index in a Mountain Array', 'Medium', lc('peak-index-in-a-mountain-array')],
          ['Find Minimum in Rotated Sorted Array', 'Medium', lc('find-minimum-in-rotated-sorted-array')],
          ['Search in Rotated Sorted Array', 'Medium', lc('search-in-rotated-sorted-array')],
          ['Search in Rotated Sorted Array II', 'Medium', lc('search-in-rotated-sorted-array-ii')],
          ['Find Peak Element', 'Medium', lc('find-peak-element')],
          ['Find in Mountain Array', 'Hard', lc('find-in-mountain-array')]
        ]
      },
      {
        num: 46,
        name: 'Binary Search on Answer',
        problems: [
          ['Koko Eating Bananas', 'Medium', lc('koko-eating-bananas')],
          ['Maximum Candies Allocated to K Children', 'Medium', lc('maximum-candies-allocated-to-k-children')],
          ['Minimum Limit of Balls in a Bag', 'Medium', lc('minimum-limit-of-balls-in-a-bag')],
          ['Minimum Number of Days to Make m Bouquets', 'Medium', lc('minimum-number-of-days-to-make-m-bouquets')],
          ['Capacity To Ship Packages Within D Days', 'Medium', lc('capacity-to-ship-packages-within-d-days')],
          ['Minimized Maximum of Products Distributed to Any Store', 'Medium', lc('minimized-maximum-of-products-distributed-to-any-store')],
          ['Minimize Max Distance to Gas Station', 'Hard', lc('minimize-max-distance-to-gas-station')],
          ['Split Array Largest Sum', 'Hard', lc('split-array-largest-sum')]
        ]
      },
      {
        num: 47,
        name: 'Median/Kth of Two Arrays',
        problems: [
          ['Kth Smallest Element in a Sorted Matrix', 'Medium', lc('kth-smallest-element-in-a-sorted-matrix')],
          ['Median of Two Sorted Arrays', 'Hard', lc('median-of-two-sorted-arrays')],
          ['Find K-th Smallest Pair Distance', 'Hard', lc('find-k-th-smallest-pair-distance')]
        ]
      }
    ]
  },
  {
    family: 'Graph Traversal Patterns (DFS & BFS)',
    patterns: [
      {
        num: 48,
        name: 'DFS - Connected Components / Island Counting',
        problems: [
          ['Flood Fill', 'Easy', lc('flood-fill')],
          ['Island Perimeter', 'Easy', lc('island-perimeter')],
          ['Max Area of Island', 'Medium', lc('max-area-of-island')],
          ['Pacific Atlantic Water Flow', 'Medium', lc('pacific-atlantic-water-flow')],
          ['Surrounded Regions', 'Medium', lc('surrounded-regions')],
          ['Number of Enclaves', 'Medium', lc('number-of-enclaves')],
          ['Number of Closed Islands', 'Medium', lc('number-of-closed-islands')],
          ['Count Sub Islands', 'Medium', lc('count-sub-islands')],
          ['Detonate the Maximum Bombs', 'Medium', lc('detonate-the-maximum-bombs')],
          ['Number of Provinces', 'Medium', lc('number-of-provinces')],
          ['Number of Islands', 'Medium', lc('number-of-islands')],
          ['Keys and Rooms', 'Medium', lc('keys-and-rooms')],
          ['Evaluate Division', 'Medium', lc('evaluate-division')]
        ]
      },
      {
        num: 49,
        name: 'BFS - Connected Components / Island Counting',
        problems: [
          ['01 Matrix', 'Medium', lc('01-matrix')],
          ['Shortest Path in Binary Matrix', 'Medium', lc('shortest-path-in-binary-matrix')],
          ['Rotting Oranges', 'Medium', lc('rotting-oranges')],
          ['Walls and Gates', 'Medium', lc('walls-and-gates')],
          ['Word Ladder', 'Hard', lc('word-ladder')]
        ]
      },
      {
        num: 50,
        name: 'Deep Copy and Cloning',
        problems: [
          ['Clone Graph', 'Medium', lc('clone-graph')],
          ['Find the City With the Smallest Number of Neighbors at a Threshold Distance', 'Medium', lc('find-the-city-with-the-smallest-number-of-neighbors-at-a-threshold-distance')],
          ['Copy List with Random Pointer', 'Medium', lc('copy-list-with-random-pointer')],
          ['Clone N-ary Tree', 'Medium', lc('clone-n-ary-tree')]
        ]
      },
      {
        num: 51,
        name: 'DFS - Cycle Detection (Directed)',
        problems: [
          ['Find Eventual Safe States', 'Medium', lc('find-eventual-safe-states')],
          ['Course Schedule II', 'Medium', lc('course-schedule-ii')],
          ['All Paths from Source Lead to Destination', 'Medium', lc('all-paths-from-source-lead-to-destination')],
          ['Course Schedule', 'Medium', lc('course-schedule')]
        ]
      },
      {
        num: 52,
        name: 'BFS - Topological Sort (Kahn)',
        problems: [
          ['Course Schedule', 'Medium', lc('course-schedule')],
          ['Course Schedule II', 'Medium', lc('course-schedule-ii')],
          ['Minimum Height Trees', 'Medium', lc('minimum-height-trees')],
          ['Find All Possible Recipes from Given Supplies', 'Medium', lc('find-all-possible-recipes-from-given-supplies')],
          ['Parallel Courses', 'Medium', lc('parallel-courses')],
          ['Sequence Reconstruction', 'Medium', lc('sequence-reconstruction')],
          ['Course Schedule IV', 'Medium', lc('course-schedule-iv')],
          ['Parallel Courses III', 'Hard', lc('parallel-courses-iii')],
          ['Largest Color Value in a Directed Graph', 'Hard', lc('largest-color-value-in-a-directed-graph')],
          ['Build a Matrix With Conditions', 'Hard', lc('build-a-matrix-with-conditions')],
          ['Alien Dictionary', 'Hard', lc('alien-dictionary')]
        ]
      },
      {
        num: 53,
        name: 'Union-Find (DSU)',
        problems: [
          ['Number of Islands', 'Medium', lc('number-of-islands')],
          ['Number of Provinces', 'Medium', lc('number-of-provinces')],
          ['Redundant Connection', 'Medium', lc('redundant-connection')],
          ['Sentence Similarity II', 'Medium', lc('sentence-similarity-ii')],
          ['Graph Valid Tree', 'Medium', lc('graph-valid-tree')],
          ['Accounts Merge', 'Medium', lc('accounts-merge')],
          ['The Earliest Moment When Everyone Become Friends', 'Medium', lc('the-earliest-moment-when-everyone-become-friends')],
          ['Regions Cut By Slashes', 'Medium', lc('regions-cut-by-slashes')],
          ['Most Stones Removed with Same Row or Column', 'Medium', lc('most-stones-removed-with-same-row-or-column')],
          ['Number of Connected Components in an Undirected Graph', 'Medium', lc('number-of-connected-components-in-an-undirected-graph')],
          ['Largest Component Size by Common Factor', 'Hard', lc('largest-component-size-by-common-factor')],
          ['Number of Islands II', 'Hard', lc('number-of-islands-ii')],
          ['Greatest Common Divisor Traversal', 'Hard', lc('greatest-common-divisor-traversal')]
        ]
      },
      {
        num: 54,
        name: 'Shortest Path (Bellman-Ford / BFS+K)',
        problems: [
          ['Shortest Path with Alternating Colors', 'Medium', lc('shortest-path-with-alternating-colors')],
          ['Cheapest Flights Within K Stops', 'Medium', lc('cheapest-flights-within-k-stops')]
        ]
      },
      {
        num: 55,
        name: 'Shortest Path (Dijkstra)',
        problems: [
          ['Path With Minimum Effort', 'Medium', lc('path-with-minimum-effort')],
          ['Path with Maximum Probability', 'Medium', lc('path-with-maximum-probability')],
          ['Number of Ways to Arrive at Destination', 'Medium', lc('number-of-ways-to-arrive-at-destination')],
          ['Network Delay Time', 'Medium', lc('network-delay-time')],
          ['Find the Safest Path in a Grid', 'Medium', lc('find-the-safest-path-in-a-grid')],
          ['Minimum Weighted Subgraph With the Required Paths', 'Hard', lc('minimum-weighted-subgraph-with-the-required-paths')],
          ['Minimum Time to Visit a Cell In a Grid', 'Hard', lc('minimum-time-to-visit-a-cell-in-a-grid')],
          ['Minimum Obstacle Removal to Reach Corner', 'Hard', lc('minimum-obstacle-removal-to-reach-corner')],
          ['Swim in Rising Water', 'Hard', lc('swim-in-rising-water')],
          ['Second Minimum Time to Reach Destination', 'Hard', lc('second-minimum-time-to-reach-destination')]
        ]
      },
      {
        num: 56,
        name: 'Bidirectional BFS',
        problems: [
          ['Open the Lock', 'Medium', lc('open-the-lock')],
          ['Word Ladder II', 'Hard', lc('word-ladder-ii')],
          ['Bus Routes', 'Hard', lc('bus-routes')]
        ]
      },
      {
        num: 57,
        name: 'Minimum Spanning Tree',
        problems: [
          ['Connecting Cities With Minimum Cost', 'Medium', lc('connecting-cities-with-minimum-cost')],
          ['Min Cost to Connect All Points', 'Medium', lc('min-cost-to-connect-all-points')],
          ['Optimize Water Distribution in a Village', 'Hard', lc('optimize-water-distribution-in-a-village')]
        ]
      },
      {
        num: 58,
        name: 'Bridges and Articulation Points',
        problems: [
          ['Critical Connections in a Network', 'Hard', lc('critical-connections-in-a-network')],
          ['Find Critical and Pseudo-Critical Edges in Minimum Spanning Tree', 'Hard', lc('find-critical-and-pseudo-critical-edges-in-minimum-spanning-tree')]
        ]
      }
    ]
  },
  {
    family: 'Greedy Patterns',
    patterns: [
      {
        num: 59,
        name: 'Sorting-Based Greedy',
        problems: [
          ['Assign Cookies', 'Easy', lc('assign-cookies')],
          ['Lemonade Change', 'Easy', lc('lemonade-change')],
          ['Queue Reconstruction by Height', 'Medium', lc('queue-reconstruction-by-height')],
          ['Two City Scheduling', 'Medium', lc('two-city-scheduling')],
          ['Hand of Straights', 'Medium', lc('hand-of-straights')],
          ['Merge Triplets to Form Target Triplet', 'Medium', lc('merge-triplets-to-form-target-triplet')],
          ['Sort an Array', 'Medium', lc('sort-an-array')],
          ['Candy', 'Hard', lc('candy')]
        ]
      },
      {
        num: 60,
        name: 'Interval Merging/Scheduling',
        problems: [
          ['Meeting Rooms', 'Easy', lc('meeting-rooms')],
          ['Divide Intervals Into Minimum Number of Groups', 'Medium', lc('divide-intervals-into-minimum-number-of-groups')],
          ['Insert Interval', 'Medium', lc('insert-interval')],
          ['Merge Intervals', 'Medium', lc('merge-intervals')],
          ['Non-overlapping Intervals', 'Medium', lc('non-overlapping-intervals')]
        ]
      },
      {
        num: 61,
        name: 'Jump Game Reachability/Minimization',
        problems: [
          ['Jump Game II', 'Medium', lc('jump-game-ii')],
          ['Jump Game', 'Medium', lc('jump-game')]
        ]
      },
      {
        num: 62,
        name: 'Buy/Sell Stock',
        problems: [
          ['Best Time to Buy and Sell Stock', 'Easy', lc('best-time-to-buy-and-sell-stock')],
          ['Best Time to Buy and Sell Stock II', 'Medium', lc('best-time-to-buy-and-sell-stock-ii')]
        ]
      },
      {
        num: 63,
        name: 'Task Scheduling',
        problems: [
          ['Reorganize String', 'Medium', lc('reorganize-string')],
          ['Task Scheduler', 'Medium', lc('task-scheduler')],
          ['Distant Barcodes', 'Medium', lc('distant-barcodes')],
          ['Dota2 Senate', 'Medium', lc('dota2-senate')]
        ]
      },
      {
        num: 64,
        name: 'Gas Station Circuit',
        problems: [
          ['Gas Station', 'Medium', lc('gas-station')]
        ]
      },
      {
        num: 65,
        name: 'Line Sweep',
        problems: [
          ['Interval List Intersections', 'Medium', lc('interval-list-intersections')],
          ['Partition Labels', 'Medium', lc('partition-labels')],
          ['Car Pooling', 'Medium', lc('car-pooling')],
          ['Employee Free Time', 'Hard', lc('employee-free-time')]
        ]
      }
    ]
  },
  {
    family: 'Backtracking Patterns',
    patterns: [
      {
        num: 66,
        name: 'Subsets',
        problems: [
          ['Sum of All Subset XOR Totals', 'Easy', lc('sum-of-all-subset-xor-totals')],
          ['Combinations', 'Medium', lc('combinations')],
          ['Letter Combinations of a Phone Number', 'Medium', lc('letter-combinations-of-a-phone-number')],
          ['Subsets', 'Medium', lc('subsets')],
          ['Subsets II', 'Medium', lc('subsets-ii')]
        ]
      },
      {
        num: 67,
        name: 'Permutations',
        problems: [
          ['Permutations', 'Medium', lc('permutations')],
          ['Next Permutation', 'Medium', lc('next-permutation')],
          ['Permutations II', 'Medium', lc('permutations-ii')],
          ['Permutation Sequence', 'Hard', lc('permutation-sequence')]
        ]
      },
      {
        num: 68,
        name: 'Combination Sum',
        problems: [
          ['Combination Sum', 'Medium', lc('combination-sum')],
          ['Combination Sum II', 'Medium', lc('combination-sum-ii')],
          ['Partition to K Equal Sum Subsets', 'Medium', lc('partition-to-k-equal-sum-subsets')]
        ]
      },
      {
        num: 69,
        name: 'Parentheses Generation',
        problems: [
          ['Generate Parentheses', 'Medium', lc('generate-parentheses')],
          ['Remove Invalid Parentheses', 'Hard', lc('remove-invalid-parentheses')]
        ]
      },
      {
        num: 70,
        name: 'Word Search/Grid Path',
        problems: [
          ['Check if Word Can Be Placed In Crossword', 'Medium', lc('check-if-word-can-be-placed-in-crossword')],
          ['Word Search', 'Medium', lc('word-search')],
          ['Word Search II', 'Hard', lc('word-search-ii')]
        ]
      },
      {
        num: 71,
        name: 'Palindrome Partitioning',
        problems: [
          ['Palindrome Partitioning', 'Medium', lc('palindrome-partitioning')],
          ['Pseudo-Palindromic Paths in a Binary Tree', 'Medium', lc('pseudo-palindromic-paths-in-a-binary-tree')],
          ['Palindrome Partitioning II', 'Hard', lc('palindrome-partitioning-ii')]
        ]
      },
      {
        num: 72,
        name: 'N-Queens/Constraint Satisfaction',
        problems: [
          ['Matchsticks to Square', 'Medium', lc('matchsticks-to-square')],
          ['Sudoku Solver', 'Hard', lc('sudoku-solver')],
          ['N-Queens', 'Hard', lc('n-queens')],
          ['N-Queens II', 'Hard', lc('n-queens-ii')]
        ]
      }
    ]
  },
  {
    family: 'Dynamic Programming (DP) Patterns',
    patterns: [
      {
        num: 73,
        name: 'Fibonacci Style',
        problems: [
          ['Climbing Stairs', 'Easy', lc('climbing-stairs')],
          ['Min Cost Climbing Stairs', 'Easy', lc('min-cost-climbing-stairs')],
          ['Fibonacci Number', 'Easy', lc('fibonacci-number')],
          ['N-th Tribonacci Number', 'Easy', lc('n-th-tribonacci-number')],
          ['House Robber III', 'Medium', lc('house-robber-iii')],
          ['House Robber II', 'Medium', lc('house-robber-ii')],
          ['Delete and Earn', 'Medium', lc('delete-and-earn')],
          ['Decode Ways', 'Medium', lc('decode-ways')],
          ['House Robber', 'Medium', lc('house-robber')],
          ['Integer Break', 'Medium', lc('integer-break')],
          ['Stone Game III', 'Hard', lc('stone-game-iii')]
        ]
      },
      {
        num: 74,
        name: 'Kadane Max/Min Subarray',
        problems: [
          ['Maximum Subarray', 'Medium', lc('maximum-subarray')],
          ['Maximum Sum Circular Subarray', 'Medium', lc('maximum-sum-circular-subarray')],
          ['Maximum Absolute Sum of Any Subarray', 'Medium', lc('maximum-absolute-sum-of-any-subarray')],
          ['Maximum Product Subarray', 'Medium', lc('maximum-product-subarray')]
        ]
      },
      {
        num: 75,
        name: 'Unique Paths',
        problems: [
          ['Triangle', 'Medium', lc('triangle')],
          ['Unique Paths II', 'Medium', lc('unique-paths-ii')],
          ['Minimum Path Sum', 'Medium', lc('minimum-path-sum')],
          ['Count Square Submatrices with All Ones', 'Medium', lc('count-square-submatrices-with-all-ones')],
          ['Unique Paths', 'Medium', lc('unique-paths')],
          ['Minimum Falling Path Sum', 'Medium', lc('minimum-falling-path-sum')],
          ['Maximal Square', 'Medium', lc('maximal-square')],
          ['Interleaving String', 'Medium', lc('interleaving-string')],
          ['Longest Increasing Path in a Matrix', 'Hard', lc('longest-increasing-path-in-a-matrix')]
        ]
      },
      {
        num: 76,
        name: '0/1 Knapsack',
        problems: [
          ['Target Sum', 'Medium', lc('target-sum')],
          ['Partition Equal Subset Sum', 'Medium', lc('partition-equal-subset-sum')],
          ['Last Stone Weight II', 'Medium', lc('last-stone-weight-ii')]
        ]
      },
      {
        num: 77,
        name: 'Coin Change',
        problems: [
          ['Coin Change', 'Medium', lc('coin-change')],
          ['Coin Change II', 'Medium', lc('coin-change-ii')],
          ['Combination Sum IV', 'Medium', lc('combination-sum-iv')],
          ['Perfect Squares', 'Medium', lc('perfect-squares')]
        ]
      },
      {
        num: 78,
        name: 'Longest Common Subsequence',
        problems: [
          ['Longest Common Subsequence', 'Medium', lc('longest-common-subsequence')],
          ['Shortest Common Supersequence', 'Hard', lc('shortest-common-supersequence')],
          ['Minimum Insertion Steps to Make a String Palindrome', 'Hard', lc('minimum-insertion-steps-to-make-a-string-palindrome')],
          ['Distinct Subsequences', 'Hard', lc('distinct-subsequences')]
        ]
      },
      {
        num: 79,
        name: 'Word Break',
        problems: [
          ['Word Break', 'Medium', lc('word-break')],
          ['Word Break II', 'Hard', lc('word-break-ii')]
        ]
      },
      {
        num: 80,
        name: 'Longest Increasing Subsequence',
        problems: [
          ['Longest Increasing Subsequence', 'Medium', lc('longest-increasing-subsequence')],
          ['Longest Increasing Subsequence II', 'Hard', lc('longest-increasing-subsequence-ii')],
          ['Minimum Number of Removals to Make Mountain Array', 'Hard', lc('minimum-number-of-removals-to-make-mountain-array')],
          ['Russian Doll Envelopes', 'Hard', lc('russian-doll-envelopes')]
        ]
      },
      {
        num: 81,
        name: 'Stock Problems',
        problems: [
          ['Best Time to Buy and Sell Stock', 'Easy', lc('best-time-to-buy-and-sell-stock')],
          ['Best Time to Buy and Sell Stock II', 'Medium', lc('best-time-to-buy-and-sell-stock-ii')],
          ['Best Time to Buy and Sell Stock with Cooldown', 'Medium', lc('best-time-to-buy-and-sell-stock-with-cooldown')],
          ['Best Time to Buy and Sell Stock IV', 'Hard', lc('best-time-to-buy-and-sell-stock-iv')],
          ['Best Time to Buy and Sell Stock III', 'Hard', lc('best-time-to-buy-and-sell-stock-iii')]
        ]
      },
      {
        num: 82,
        name: 'Edit Distance',
        problems: [
          ['Delete Operation for Two Strings', 'Medium', lc('delete-operation-for-two-strings')],
          ['Edit Distance', 'Medium', lc('edit-distance')],
          ['Minimum ASCII Delete Sum for Two Strings', 'Medium', lc('minimum-ascii-delete-sum-for-two-strings')],
          ['Regular Expression Matching', 'Hard', lc('regular-expression-matching')]
        ]
      },
      {
        num: 83,
        name: 'Interval DP',
        problems: [
          ['Stone Game', 'Medium', lc('stone-game')],
          ['Stone Game II', 'Medium', lc('stone-game-ii')],
          ['Remove Boxes', 'Hard', lc('remove-boxes')],
          ['Burst Balloons', 'Hard', lc('burst-balloons')]
        ]
      },
      {
        num: 84,
        name: 'Catalan Numbers',
        problems: [
          ['Unique Binary Search Trees II', 'Medium', lc('unique-binary-search-trees-ii')],
          ['Unique Binary Search Trees', 'Medium', lc('unique-binary-search-trees')],
          ['Different Ways to Add Parentheses', 'Medium', lc('different-ways-to-add-parentheses')]
        ]
      }
    ]
  },
  {
    family: 'String Manipulation Patterns',
    patterns: [
      {
        num: 85,
        name: 'Anagram Check',
        problems: [
          ['Valid Anagram', 'Easy', lc('valid-anagram')],
          ['Group Anagrams', 'Medium', lc('group-anagrams')]
        ]
      },
      {
        num: 86,
        name: 'Palindrome Check',
        problems: [
          ['Valid Palindrome II', 'Easy', lc('valid-palindrome-ii')],
          ['Valid Palindrome', 'Easy', lc('valid-palindrome')],
          ['Palindrome Number', 'Easy', lc('palindrome-number')]
        ]
      },
      {
        num: 87,
        name: 'Repeated Substring Detection',
        problems: [
          ['Find the Index of the First Occurrence in a String', 'Easy', lc('find-the-index-of-the-first-occurrence-in-a-string')],
          ['Repeated Substring Pattern', 'Easy', lc('repeated-substring-pattern')],
          ['Greatest Common Divisor of Strings', 'Easy', lc('greatest-common-divisor-of-strings')],
          ['Repeated String Match', 'Medium', lc('repeated-string-match')]
        ]
      },
      {
        num: 88,
        name: 'Naive/KMP/Rabin-Karp Search',
        problems: [
          ['Rotate String', 'Easy', lc('rotate-string')],
          ['Find the Index of the First Occurrence in a String', 'Easy', lc('find-the-index-of-the-first-occurrence-in-a-string')],
          ['Longest Common Prefix', 'Easy', lc('longest-common-prefix')],
          ['Repeated String Match', 'Medium', lc('repeated-string-match')],
          ['Find Beautiful Indices in the Given Array II', 'Hard', lc('find-beautiful-indices-in-the-given-array-ii')],
          ['Shortest Palindrome', 'Hard', lc('shortest-palindrome')]
        ]
      },
      {
        num: 89,
        name: 'Integer and Roman Conversion',
        problems: [
          ['Roman to Integer', 'Easy', lc('roman-to-integer')],
          ['Excel Sheet Column Title', 'Easy', lc('excel-sheet-column-title')],
          ['String to Integer (atoi)', 'Medium', lc('string-to-integer-atoi')],
          ['Integer to Roman', 'Medium', lc('integer-to-roman')]
        ]
      },
      {
        num: 90,
        name: 'Multiply Strings',
        problems: [
          ['Add Strings', 'Easy', lc('add-strings')],
          ['Add Binary', 'Easy', lc('add-binary')],
          ['Multiply Strings', 'Medium', lc('multiply-strings')]
        ]
      }
    ]
  },
  {
    family: 'Bit Manipulation Patterns',
    patterns: [
      {
        num: 91,
        name: 'Power of Two/Four',
        problems: [
          ['Power of Four', 'Easy', lc('power-of-four')],
          ['Power of Two', 'Easy', lc('power-of-two')],
          ['Pow(x, n)', 'Medium', lc('powx-n')],
          ['Bitwise AND of Numbers Range', 'Medium', lc('bitwise-and-of-numbers-range')],
          ['Minimum Array End', 'Medium', lc('minimum-array-end')]
        ]
      },
      {
        num: 92,
        name: 'Bitwise AND - Set Bit Count',
        problems: [
          ['Power of Two', 'Easy', lc('power-of-two')],
          ['Number of 1 Bits', 'Easy', lc('number-of-1-bits')],
          ['Reverse Bits', 'Easy', lc('reverse-bits')]
        ]
      },
      {
        num: 93,
        name: 'Bitwise XOR - Single/Missing Number',
        problems: [
          ['Single Number', 'Easy', lc('single-number')],
          ['Find the Difference', 'Easy', lc('find-the-difference')],
          ['Missing Number', 'Easy', lc('missing-number')],
          ['Single Number II', 'Medium', lc('single-number-ii')],
          ['Sum of Two Integers', 'Medium', lc('sum-of-two-integers')]
        ]
      },
      {
        num: 94,
        name: 'Bitwise DP - Counting Bits',
        problems: [
          ['Counting Bits', 'Easy', lc('counting-bits')],
          ['Parallel Courses', 'Medium', lc('parallel-courses')]
        ]
      }
    ]
  },
  {
    family: 'Design Patterns',
    patterns: [
      {
        num: 95,
        name: 'General Design',
        problems: [
          ['Moving Average from Data Stream', 'Easy', lc('moving-average-from-data-stream')],
          ['Design HashMap', 'Easy', lc('design-hashmap')],
          ['Design Compressed String Iterator', 'Easy', lc('design-compressed-string-iterator')],
          ['Logger Rate Limiter', 'Easy', lc('logger-rate-limiter')],
          ['Implement Stack using Queues', 'Easy', lc('implement-stack-using-queues')],
          ['Implement Queue using Stacks', 'Easy', lc('implement-queue-using-stacks')],
          ['Design Circular Queue', 'Medium', lc('design-circular-queue')],
          ['Min Stack', 'Medium', lc('min-stack')],
          ['Tweet Counts Per Frequency', 'Medium', lc('tweet-counts-per-frequency')],
          ['Encode and Decode Strings', 'Medium', lc('encode-and-decode-strings')],
          ['Design Most Recently Used Queue', 'Medium', lc('design-most-recently-used-queue')],
          ['Design Hit Counter', 'Medium', lc('design-hit-counter')],
          ['Design a Stack With Increment Operation', 'Medium', lc('design-a-stack-with-increment-operation')],
          ['Flatten Nested List Iterator', 'Medium', lc('flatten-nested-list-iterator')],
          ['Detect Squares', 'Medium', lc('detect-squares')],
          ['Flatten 2D Vector', 'Medium', lc('flatten-2d-vector')],
          ['Smallest Number in Infinite Set', 'Medium', lc('smallest-number-in-infinite-set')],
          ['Snapshot Array', 'Medium', lc('snapshot-array')],
          ['Stock Price Fluctuation', 'Medium', lc('stock-price-fluctuation')],
          ['Product of the Last K Numbers', 'Medium', lc('product-of-the-last-k-numbers')],
          ['Time Based Key-Value Store', 'Medium', lc('time-based-key-value-store')],
          ['Design Phone Directory', 'Medium', lc('design-phone-directory')],
          ['Design Snake Game', 'Medium', lc('design-snake-game')],
          ['RLE Iterator', 'Medium', lc('rle-iterator')],
          ['LRU Cache', 'Medium', lc('lru-cache')],
          ['Insert Delete GetRandom O(1)', 'Medium', lc('insert-delete-getrandom-o1')],
          ['Design Circular Deque', 'Medium', lc('design-circular-deque')],
          ['LFU Cache', 'Hard', lc('lfu-cache')],
          ['Find Median from Data Stream', 'Hard', lc('find-median-from-data-stream')],
          ['All O`one Data Structure', 'Hard', lc('all-oone-data-structure')],
          ['Design a Text Editor', 'Hard', lc('design-a-text-editor')],
          ['Design Search Autocomplete System', 'Hard', lc('design-search-autocomplete-system')],
          ['Range Module', 'Hard', lc('range-module')]
        ]
      },
      {
        num: 96,
        name: 'Tries',
        problems: [
          ['Longest Word in Dictionary', 'Easy', lc('longest-word-in-dictionary')],
          ['Implement Trie (Prefix Tree)', 'Medium', lc('implement-trie-prefix-tree')],
          ['Design Add and Search Words Data Structure', 'Medium', lc('design-add-and-search-words-data-structure')],
          ['Replace Words', 'Medium', lc('replace-words')],
          ['Extra Characters in a String', 'Medium', lc('extra-characters-in-a-string')],
          ['Design Search Autocomplete System', 'Hard', lc('design-search-autocomplete-system')],
          ['Word Squares', 'Hard', lc('word-squares')],
          ['Prefix and Suffix Search', 'Hard', lc('prefix-and-suffix-search')]
        ]
      }
    ]
  },
  {
    family: 'Segment Tree & Fenwick Tree Patterns',
    patterns: [
      {
        num: 97,
        name: 'Fenwick Tree - Prefix Queries/Inversions',
        problems: [
          ['Design Most Recently Used Queue', 'Medium', lc('design-most-recently-used-queue')],
          ['Longest Increasing Subsequence II', 'Hard', lc('longest-increasing-subsequence-ii')]
        ]
      },
      {
        num: 98,
        name: 'Segment Tree - Range Sum/Point Update',
        problems: [
          ['Longest Increasing Subsequence II', 'Hard', lc('longest-increasing-subsequence-ii')],
          ['Range Module', 'Hard', lc('range-module')]
        ]
      },
      {
        num: 99,
        name: 'Range & Inversion Queries (BIT / Segment Tree)',
        problems: [
          ['Count of Smaller Numbers After Self', 'Hard', lc('count-of-smaller-numbers-after-self')],
          ['Range Sum Query - Mutable', 'Medium', lc('range-sum-query-mutable')]
        ]
      }
    ]
  }
];

async function run() {
  await connectDB();

  const slug = '99-dsa-patterns-sheet';
  const problemsByLink = new Map();
  let patternCount = 0;

  for (const sec of PATTERN_SECTIONS) {
    for (const pat of sec.patterns) {
      patternCount += 1;
      const patternLabel = `${pat.num}. ${pat.name}`;

      for (const [title, difficulty, link] of pat.problems) {
        const cleanLink = String(link || '').trim();
        const key = cleanLink.toLowerCase().replace(/\/+$/, '') || toSlug(title);

        if (!problemsByLink.has(key)) {
          problemsByLink.set(key, {
            pid: `p99-${toSlug(title) || problemsByLink.size + 1}`,
            title,
            topic: patternLabel,
            topics: [patternLabel, sec.family],
            family: sec.family,
            subtopic: patternLabel,
            difficulty,
            link: cleanLink,
            note: ''
          });
        } else {
          const existing = problemsByLink.get(key);
          if (!existing.topics.includes(patternLabel)) {
            existing.topics.push(patternLabel);
          }
          if (!existing.topics.includes(sec.family)) {
            existing.topics.push(sec.family);
          }
        }
      }
    }
  }

  const problems = Array.from(problemsByLink.values());

  await PrepItem.findOneAndUpdate(
    { slug },
    {
      $set: {
        title: '99 DSA Patterns Sheet (2026-27)',
        slug,
        category: 'dsa-patterns',
        itemType: 'sheet',
        companyName: '',
        logoUrl: '',
        summary: `Practice ${problems.length} curated LeetCode problems across ${patternCount} DSA patterns and 16 core families.`,
        problems,
        order: 1
      }
    },
    { upsert: true, returnDocument: 'after' }
  );

  console.log(`Seeded ${patternCount} DSA patterns (${problems.length} unique problems) into MongoDB.`);
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error('Seed error:', err);
  process.exit(1);
});
