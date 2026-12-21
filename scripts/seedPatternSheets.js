const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const mongoose = require('mongoose');
const PrepCategory = require('../models/PrepCategory');
const PrepItem = require('../models/PrepItem');

const FAMILIES = [
  { name: 'Two Pointer Patterns', min: 1, max: 7 },
  { name: 'Array/Matrix Manipulation Patterns', min: 8, max: 17 },
  { name: 'Linked List Manipulation Patterns', min: 18, max: 22 },
  { name: 'Tree Traversal Patterns (DFS & BFS)', min: 23, max: 28 },
  { name: 'Sliding Window Patterns', min: 29, max: 32 },
  { name: 'Stack Patterns', min: 33, max: 38 },
  { name: 'Heap (Priority Queue) Patterns', min: 39, max: 42 },
  { name: 'Binary Search Patterns', min: 43, max: 47 },
  { name: 'Graph Traversal Patterns (DFS & BFS)', min: 48, max: 58 },
  { name: 'Greedy Patterns', min: 59, max: 65 },
  { name: 'Backtracking Patterns', min: 66, max: 72 },
  { name: 'Dynamic Programming (DP) Patterns', min: 73, max: 84 },
  { name: 'String Manipulation Patterns', min: 85, max: 90 },
  { name: 'Bit Manipulation Patterns', min: 91, max: 94 },
  { name: 'Design Patterns', min: 95, max: 96 },
  { name: 'Segment Tree & Fenwick Tree Patterns', min: 97, max: 98 }
];

// Flags per slot: B = Blind 75, 1 = NeetCode 150, 2 = NeetCode 250, 3 = 30-Day, 6 = 60-Day
const MASTER_PATTERNS = [
  [1, '1. Converging', [
    ['Squares of a Sorted Array', 'Easy', '6'],
    ['3Sum', 'Medium', 'B1236'],
    ['Container With Most Water', 'Medium', 'B1236'],
    ['Two Sum II - Input Array Is Sorted', 'Medium', '1236'],
    ['4Sum', 'Medium', '26'],
    ['3Sum Closest', 'Medium', '6'],
    ['Boats to Save People', 'Medium', '26'],
    ['3Sum Smaller', 'Medium', '6']
  ]],
  [2, '2. String Reversal', [
    ['Reverse String', 'Easy', '26'],
    ['Reverse String II', 'Easy', ''],
    ['Reverse Vowels of a String', 'Easy', '6'],
    ['Reverse Words in a String', 'Medium', '36'],
    ['Reverse Integer', 'Medium', '12']
  ]],
  [3, '3. In-place Array Modification', [
    ['Remove Element', 'Easy', '26'],
    ['Remove Duplicates from Sorted Array', 'Easy', '236'],
    ['Move Zeroes', 'Easy', '36'],
    ['Sort Array By Parity', 'Easy', ''],
    ['Intersection of Two Arrays', 'Easy', '6'],
    ['Merge Strings Alternately', 'Easy', '2'],
    ['Separate Black and White Balls', 'Medium', ''],
    ['Remove Duplicates from Sorted Array II', 'Medium', '6'],
    ['Move Pieces to Obtain a String', 'Medium', '6'],
    ['Sort Colors', 'Medium', '236'],
    ['String Compression', 'Medium', '6'],
    ['Trapping Rain Water', 'Hard', '12']
  ]],
  [4, '4. Fast and Slow', [
    ['Happy Number', 'Easy', '126'],
    ['Linked List Cycle', 'Easy', 'B1236'],
    ['Is Subsequence', 'Easy', ''],
    ['Find the Duplicate Number', 'Medium', '1236']
  ]],
  [5, '5. Fixed Separation', [
    ['Middle of the Linked List', 'Easy', ''],
    ['Remove Nth Node From End of List', 'Medium', 'B1236'],
    ['Delete the Middle Node of a Linked List', 'Medium', '6']
  ]],
  [6, '6. String Comparison with Special Characters', [
    ['Backspace String Compare', 'Easy', '6'],
    ['Crawler Log Folder', 'Easy', ''],
    ['Removing Stars From a String', 'Medium', '6']
  ]],
  [7, '7. Expanding From Center', [
    ['Palindromic Substrings', 'Medium', 'B126'],
    ['Longest Palindromic Substring', 'Medium', 'B1236']
  ]],
  [8, '8. Plus One', [
    ['Add Binary', 'Easy', '26'],
    ['Plus One', 'Easy', '1236'],
    ['Add to Array-Form of Integer', 'Easy', '6'],
    ['Multiply Strings', 'Medium', '126']
  ]],
  [9, '9. Merge Sorted Array', [
    ['Squares of a Sorted Array', 'Easy', '6'],
    ['Merge Sorted Array', 'Easy', '236']
  ]],
  [10, '10. In-place Rotation', [
    ['Transpose Matrix', 'Easy', '2'],
    ['Concatenation of Array', 'Easy', '2'],
    ['Rotate Array', 'Medium', '26'],
    ['Rotate Image', 'Medium', 'B1236']
  ]],
  [11, '11. Spiral Traversal', [
    ['Spiral Matrix', 'Medium', 'B1236'],
    ['Spiral Matrix IV', 'Medium', ''],
    ['Spiral Matrix II', 'Medium', ''],
    ['Spiral Matrix III', 'Medium', '']
  ]],
  [12, '12. Set Matrix Zeroes', [
    ['Set Matrix Zeroes', 'Medium', 'B1236'],
    ['Game of Life', 'Medium', '6'],
    ['Diagonal Traverse', 'Medium', '']
  ]],
  [13, '13. Product Except Self', [
    ['Product of Array Except Self', 'Medium', 'B1236'],
    ['Longest Mountain in Array', 'Medium', '6']
  ]],
  [14, '14. Hashing - Frequency Map', [
    ['Two Sum', 'Easy', 'B1236'],
    ['Valid Anagram', 'Easy', 'B1236'],
    ['Majority Element', 'Easy', '2'],
    ['Find the Town Judge', 'Easy', '2'],
    ['Verifying an Alien Dictionary', 'Easy', '2'],
    ['Group Anagrams', 'Medium', 'B1236'],
    ['Top K Frequent Elements', 'Medium', 'B1236'],
    ['Sort Characters By Frequency', 'Medium', '6'],
    ['Task Scheduler', 'Medium', '1236'],
    ['Majority Element II', 'Medium', '2'],
    ['Subarray Sum Equals K', 'Medium', '2']
  ]],
  [15, '15. Hashing - Seen Check', [
    ['Happy Number', 'Easy', '126'],
    ['Intersection of Two Arrays', 'Easy', '6'],
    ['Contains Duplicate II', 'Easy', '236'],
    ['Linked List Cycle', 'Easy', 'B1236'],
    ['Contains Duplicate', 'Easy', 'B12'],
    ['Design HashSet', 'Easy', '2'],
    ['Longest Substring Without Repeating Characters', 'Medium', 'B1236'],
    ['Find the Duplicate Number', 'Medium', '1236'],
    ['Valid Sudoku', 'Medium', '12'],
    ['Longest Consecutive Sequence', 'Medium', 'B12']
  ]],
  [16, '16. Prefix Sum - Subarray and Range Query', [
    ['Product of Array Except Self', 'Medium', 'B1236'],
    ['Minimum Size Subarray Sum', 'Medium', '236'],
    ['Max Consecutive Ones III', 'Medium', '36'],
    ['Product of the Last K Numbers', 'Medium', '6'],
    ['Frequency of the Most Frequent Element', 'Medium', '6'],
    ['Range Sum Query 2D - Immutable', 'Medium', '2'],
    ['Split Array Largest Sum', 'Hard', '26']
  ]],
  [17, '17. Array - Cyclic Sort', [
    ['Missing Number', 'Easy', 'B1236'],
    ['Find All Numbers Disappeared in an Array', 'Easy', '6'],
    ['Find the Duplicate Number', 'Medium', '1236'],
    ['Find All Duplicates in an Array', 'Medium', '6'],
    ['First Missing Positive', 'Hard', '26']
  ]],
  [18, '18. Merge Two Sorted Lists', [
    ['Merge Two Sorted Lists', 'Easy', 'B1236'],
    ['Merge k Sorted Lists', 'Hard', 'B1236']
  ]],
  [19, '19. In-place Reversal', [
    ['Palindrome Linked List', 'Easy', '36'],
    ['Reverse Linked List', 'Easy', 'B1236'],
    ['Remove Duplicates from Sorted List', 'Easy', ''],
    ['Reverse Linked List II', 'Medium', '26'],
    ['Remove Duplicates from Sorted List II', 'Medium', ''],
    ['Reverse Nodes in k-Group', 'Hard', '12']
  ]],
  [20, '20. Intersection Detection', [
    ['Intersection of Two Linked Lists', 'Easy', '6'],
    ['Minimum Index Sum of Two Lists', 'Easy', '']
  ]],
  [21, '21. Addition of Numbers', [
    ['Plus One Linked List', 'Medium', ''],
    ['Add Two Numbers', 'Medium', '1236']
  ]],
  [22, '22. Reordering and Partitioning', [
    ['Rotate List', 'Medium', ''],
    ['Partition List', 'Medium', ''],
    ['Swap Nodes in Pairs', 'Medium', ''],
    ['Reorder List', 'Medium', 'B12'],
    ['Odd Even Linked List', 'Medium', ''],
    ['Insert Greatest Common Divisors in Linked List', 'Medium', '2']
  ]],
  [23, '23. Recursive Preorder', [
    ['Symmetric Tree', 'Easy', '6'],
    ['Binary Tree Paths', 'Easy', ''],
    ['Same Tree', 'Easy', 'B12'],
    ['Invert Binary Tree', 'Easy', 'B1236'],
    ['Binary Tree Preorder Traversal', 'Easy', '2'],
    ['Flatten Binary Tree to Linked List', 'Medium', ''],
    ['Smallest String Starting From Leaf', 'Medium', ''],
    ['Construct Binary Tree from Preorder and Inorder Traversal', 'Medium', 'B1236'],
    ['Count Good Nodes in Binary Tree', 'Medium', '12'],
    ['Insert into a Binary Search Tree', 'Medium', '2'],
    ['Construct Quad Tree', 'Medium', '2']
  ]],
  [24, '24. Recursive Inorder', [
    ['Binary Tree Inorder Traversal', 'Easy', '2'],
    ['Find Mode in Binary Search Tree', 'Easy', ''],
    ['Minimum Absolute Difference in BST', 'Easy', ''],
    ['Kth Smallest Element in a BST', 'Medium', 'B1236'],
    ['Validate Binary Search Tree', 'Medium', 'B1236'],
    ['Binary Search Tree Iterator', 'Medium', '6'],
    ['Delete Node in a BST', 'Medium', '2']
  ]],
  [25, '25. Recursive Postorder', [
    ['Binary Tree Postorder Traversal', 'Easy', '2'],
    ['Diameter of Binary Tree', 'Easy', '1236'],
    ['Balanced Binary Tree', 'Easy', '12'],
    ['Maximum Depth of Binary Tree', 'Easy', 'B1236'],
    ['All Nodes Distance K in Binary Tree', 'Medium', '6'],
    ['House Robber III', 'Medium', '2'],
    ['Delete Nodes And Return Forest', 'Medium', '6'],
    ['Find Leaves of Binary Tree', 'Medium', ''],
    ['Delete Leaves With a Given Value', 'Medium', '2'],
    ['Height of Binary Tree After Subtree Removal Queries', 'Hard', ''],
    ['Binary Tree Maximum Path Sum', 'Hard', 'B1236']
  ]],
  [26, '26. Level Order Traversal', [
    ['Binary Tree Right Side View', 'Medium', '1236'],
    ['Binary Tree Zigzag Level Order Traversal', 'Medium', '6'],
    ['Find Largest Value in Each Tree Row', 'Medium', ''],
    ['Maximum Level Sum of a Binary Tree', 'Medium', ''],
    ['Binary Tree Level Order Traversal', 'Medium', 'B1236']
  ]],
  [27, '27. Lowest Common Ancestor', [
    ['Lowest Common Ancestor of a Binary Tree', 'Medium', '36'],
    ['Lowest Common Ancestor of a Binary Search Tree', 'Medium', 'B1236']
  ]],
  [28, '28. Serialization and Deserialization', [
    ['Subtree of Another Tree', 'Easy', 'B12'],
    ['Find Duplicate Subtrees', 'Medium', ''],
    ['Serialize and Deserialize Binary Tree', 'Hard', 'B1236']
  ]],
  [29, '29. Fixed Size Window', [
    ['Calculate Compressed Mean', 'Easy', '6'],
    ['Find X-Sum of All K-Long Subarrays I', 'Easy', ''],
    ['Maximum Average Subarray I', 'Easy', '36'],
    ['Moving Average from Data Stream', 'Easy', '6'],
    ['Find the Power of K-Size Subarrays I', 'Medium', '']
  ]],
  [30, '30. Variable Size Window', [
    ['Contains Duplicate II', 'Easy', '236'],
    ['Find Longest Special Substring That Occurs Thrice I', 'Medium', ''],
    ["Longest Subarray of 1's After Deleting One Element", 'Medium', ''],
    ['Longest Continuous Subarray With Absolute Diff Less Than or Equal to Limit', 'Medium', ''],
    ['Maximum Frequency of an Element After Performing Operations I', 'Medium', ''],
    ['Max Consecutive Ones III', 'Medium', '36'],
    ['Maximum Good Subarray Sum', 'Medium', ''],
    ['Maximum Beauty of an Array After Applying Operation', 'Medium', ''],
    ['Continuous Subarrays', 'Medium', ''],
    ['Maximum Sum of Distinct Subarrays With Length K', 'Medium', ''],
    ['Minimum Size Subarray Sum', 'Medium', '236'],
    ['Longest Substring Without Repeating Characters', 'Medium', 'B1236'],
    ['Longest Repeating Character Replacement', 'Medium', 'B1236'],
    ['Subarray Product Less Than K', 'Medium', '6'],
    ['Take K of Each Character From Left and Right', 'Medium', ''],
    ['Frequency of the Most Frequent Element', 'Medium', '6'],
    ['Minimum Operations to Reduce X to Zero', 'Medium', ''],
    ['Fruit Into Baskets', 'Medium', '6'],
    ['Longest Turbulent Subarray', 'Medium', '2'],
    ['Jump Game VII', 'Medium', '2'],
    ['Maximum Frequency of an Element After Performing Operations II', 'Hard', ''],
    ['Minimum Window Substring', 'Hard', 'B1236']
  ]],
  [31, '31. Character Frequency Matching', [
    ['Permutation in String', 'Medium', '126'],
    ['Find All Anagrams in a String', 'Medium', '36']
  ]],
  [32, '32. Monotonic Queue (Max/Min)', [
    ['Jump Game VI', 'Medium', ''],
    ['Shortest Subarray with Sum at Least K', 'Hard', ''],
    ['Sliding Window Maximum', 'Hard', '12']
  ]],
  [33, '33. Valid Parentheses', [
    ['Valid Parentheses', 'Easy', 'B1236'],
    ['Minimum Add to Make Parentheses Valid', 'Medium', ''],
    ['Minimum Number of Swaps to Make the String Balanced', 'Medium', ''],
    ['Minimum Remove to Make Valid Parentheses', 'Medium', '6'],
    ['Valid Parenthesis String', 'Medium', '12'],
    ['Longest Valid Parentheses', 'Hard', '']
  ]],
  [34, '34. Min Stack Design', [
    ['Online Stock Span', 'Medium', '2'],
    ['Min Stack', 'Medium', '1236'],
    ['Maximum Frequency Stack', 'Hard', '2']
  ]],
  [35, '35. Simulation and Backtracking', [
    ['Crawler Log Folder', 'Easy', ''],
    ['Baseball Game', 'Easy', '2'],
    ['Asteroid Collision', 'Medium', '26'],
    ['Decode String', 'Medium', '26'],
    ['Simplify Path', 'Medium', '2'],
    ['Reconstruct Itinerary', 'Hard', '12']
  ]],
  [36, '36. Expression Evaluation', [
    ['Basic Calculator II', 'Medium', '6'],
    ['Evaluate Reverse Polish Notation', 'Medium', '1236'],
    ['Basic Calculator III', 'Hard', ''],
    ['Basic Calculator', 'Hard', '6']
  ]],
  [37, '37. Monotonic Stack', [
    ['Final Prices With a Special Discount in a Shop', 'Easy', ''],
    ['Next Greater Element I', 'Easy', '6'],
    ['Daily Temperatures', 'Medium', '1236'],
    ['Find the Most Competitive Subsequence', 'Medium', ''],
    ['Sum of Subarray Minimums', 'Medium', '6'],
    ['Online Stock Span', 'Medium', '2'],
    ['Maximum Width Ramp', 'Medium', ''],
    ['Next Greater Element II', 'Medium', ''],
    ['Remove K Digits', 'Medium', ''],
    ['Car Fleet', 'Medium', '12']
  ]],
  [38, '38. Largest Rectangle in Histogram', [
    ['Largest Rectangle in Histogram', 'Hard', '1236'],
    ['Maximal Rectangle', 'Hard', '']
  ]],
  [39, '39. Top K Elements', [
    ['Take Gifts From the Richest Pile', 'Easy', ''],
    ['Kth Largest Element in a Stream', 'Easy', '12'],
    ['Last Stone Weight', 'Easy', '12'],
    ['Relative Ranks', 'Easy', ''],
    ['K Closest Points to Origin', 'Medium', '126'],
    ['Kth Largest Element in an Array', 'Medium', '1236'],
    ['Top K Frequent Elements', 'Medium', 'B1236'],
    ['Sort Characters By Frequency', 'Medium', '6']
  ]],
  [40, '40. K-way Merge', [
    ['Find K Pairs with Smallest Sums', 'Medium', ''],
    ['Kth Smallest Element in a Sorted Matrix', 'Medium', '6'],
    ['Design Twitter', 'Medium', '12'],
    ['Smallest Range Covering Elements from K Lists', 'Hard', ''],
    ['Merge k Sorted Lists', 'Hard', 'B1236']
  ]],
  [41, '41. Two Heaps for Median', [
    ['Finding MK Average', 'Hard', ''],
    ['Find Median from Data Stream', 'Hard', 'B1236']
  ]],
  [42, '42. Scheduling/Minimum Cost', [
    ['Maximum Average Pass Ratio', 'Medium', ''],
    ['Meeting Rooms II', 'Medium', 'B1236'],
    ['Furthest Building You Can Reach', 'Medium', ''],
    ['Reorganize String', 'Medium', '2'],
    ['Single-Threaded CPU', 'Medium', '2'],
    ['The Number of the Smallest Unoccupied Chair', 'Medium', ''],
    ['Longest Happy String', 'Medium', '2'],
    ['Minimum Cost to Hire K Workers', 'Hard', ''],
    ['Meeting Rooms III', 'Hard', '2'],
    ['Minimum Interval to Include Each Query', 'Hard', '12'],
    ['IPO', 'Hard', '2']
  ]],
  [43, '43. Sorted Array Search', [
    ['Search Insert Position', 'Easy', '2'],
    ['First Bad Version', 'Easy', ''],
    ['Binary Search', 'Easy', '1236'],
    ['Kth Missing Positive Number', 'Easy', '6'],
    ['Guess Number Higher or Lower', 'Easy', '2'],
    ['Sqrt(x)', 'Easy', '236'],
    ['Single Element in a Sorted Array', 'Medium', '6'],
    ['Search a 2D Matrix', 'Medium', '1236']
  ]],
  [44, '44. First/Last Occurrence', [
    ['Find First and Last Position of Element in Sorted Array', 'Medium', '36'],
    ['Find K Closest Elements', 'Medium', '26']
  ]],
  [45, '45. Rotated Array Min/Max', [
    ['Peak Index in a Mountain Array', 'Medium', '6'],
    ['Find Minimum in Rotated Sorted Array', 'Medium', 'B1236'],
    ['Search in Rotated Sorted Array', 'Medium', 'B1236'],
    ['Search in Rotated Sorted Array II', 'Medium', '26'],
    ['Find Peak Element', 'Medium', '6'],
    ['Find in Mountain Array', 'Hard', '2']
  ]],
  [46, '46. Binary Search on Answer', [
    ['Koko Eating Bananas', 'Medium', '1236'],
    ['Maximum Candies Allocated to K Children', 'Medium', ''],
    ['Minimum Limit of Balls in a Bag', 'Medium', ''],
    ['Minimum Number of Days to Make m Bouquets', 'Medium', ''],
    ['Capacity To Ship Packages Within D Days', 'Medium', '26'],
    ['Minimized Maximum of Products Distributed to Any Store', 'Medium', ''],
    ['Minimize Max Distance to Gas Station', 'Hard', ''],
    ['Split Array Largest Sum', 'Hard', '26']
  ]],
  [47, '47. Median/Kth of Two Arrays', [
    ['Kth Smallest Element in a Sorted Matrix', 'Medium', '6'],
    ['Median of Two Sorted Arrays', 'Hard', '126'],
    ['Find K-th Smallest Pair Distance', 'Hard', '']
  ]],
  [48, '48. DFS - Connected Components/Island Counting', [
    ['Flood Fill', 'Easy', '36'],
    ['Island Perimeter', 'Easy', '2'],
    ['Max Area of Island', 'Medium', '1236'],
    ['Pacific Atlantic Water Flow', 'Medium', 'B126'],
    ['Surrounded Regions', 'Medium', '12'],
    ['Number of Enclaves', 'Medium', ''],
    ['Number of Closed Islands', 'Medium', ''],
    ['Count Sub Islands', 'Medium', ''],
    ['Detonate the Maximum Bombs', 'Medium', ''],
    ['Number of Provinces', 'Medium', '36'],
    ['Number of Islands', 'Medium', 'B1236'],
    ['Keys and Rooms', 'Medium', ''],
    ['Evaluate Division', 'Medium', '2']
  ]],
  [49, '49. BFS - Connected Components/Island Counting', [
    ['01 Matrix', 'Medium', ''],
    ['Shortest Path in Binary Matrix', 'Medium', '6'],
    ['Rotting Oranges', 'Medium', '1236'],
    ['Walls and Gates', 'Medium', '12'],
    ['Word Ladder', 'Hard', '126']
  ]],
  [50, '50. Deep Copy and Cloning', [
    ['Clone Graph', 'Medium', 'B1236'],
    ['Find the City With the Smallest Number of Neighbors at a Threshold Distance', 'Medium', ''],
    ['Copy List with Random Pointer', 'Medium', '12'],
    ['Clone N-ary Tree', 'Medium', '']
  ]],
  [51, '51. DFS - Cycle Detection (Directed)', [
    ['Find Eventual Safe States', 'Medium', ''],
    ['Course Schedule II', 'Medium', '1236'],
    ['All Paths from Source Lead to Destination', 'Medium', ''],
    ['Course Schedule', 'Medium', 'B1236']
  ]],
  [52, '52. BFS - Topological Sort (Kahn)', [
    ['Course Schedule', 'Medium', 'B1236'],
    ['Course Schedule II', 'Medium', '1236'],
    ['Minimum Height Trees', 'Medium', '2'],
    ['Find All Possible Recipes from Given Supplies', 'Medium', ''],
    ['Parallel Courses', 'Medium', ''],
    ['Sequence Reconstruction', 'Medium', ''],
    ['Course Schedule IV', 'Medium', '2'],
    ['Parallel Courses III', 'Hard', ''],
    ['Largest Color Value in a Directed Graph', 'Hard', ''],
    ['Build a Matrix With Conditions', 'Hard', '2'],
    ['Alien Dictionary', 'Hard', 'B12']
  ]],
  [53, '53. Union-Find (DSU)', [
    ['Number of Islands', 'Medium', 'B1236'],
    ['Number of Provinces', 'Medium', '36'],
    ['Redundant Connection', 'Medium', '126'],
    ['Sentence Similarity II', 'Medium', ''],
    ['Graph Valid Tree', 'Medium', 'B12'],
    ['Accounts Merge', 'Medium', '26'],
    ['The Earliest Moment When Everyone Become Friends', 'Medium', ''],
    ['Regions Cut By Slashes', 'Medium', ''],
    ['Most Stones Removed with Same Row or Column', 'Medium', ''],
    ['Number of Connected Components in an Undirected Graph', 'Medium', 'B12'],
    ['Largest Component Size by Common Factor', 'Hard', ''],
    ['Number of Islands II', 'Hard', ''],
    ['Greatest Common Divisor Traversal', 'Hard', '2']
  ]],
  [54, '54. Shortest Path (Bellman-Ford/BFS+K)', [
    ['Shortest Path with Alternating Colors', 'Medium', ''],
    ['Cheapest Flights Within K Stops', 'Medium', '126']
  ]],
  [55, '55. Shortest Path (Dijkstra)', [
    ['Path With Minimum Effort', 'Medium', '2'],
    ['Path with Maximum Probability', 'Medium', ''],
    ['Number of Ways to Arrive at Destination', 'Medium', ''],
    ['Network Delay Time', 'Medium', '126'],
    ['Find the Safest Path in a Grid', 'Medium', ''],
    ['Minimum Weighted Subgraph With the Required Paths', 'Hard', ''],
    ['Minimum Time to Visit a Cell In a Grid', 'Hard', ''],
    ['Minimum Obstacle Removal to Reach Corner', 'Hard', ''],
    ['Swim in Rising Water', 'Hard', '12'],
    ['Second Minimum Time to Reach Destination', 'Hard', '']
  ]],
  [56, '56. Bidirectional BFS', [
    ['Open the Lock', 'Medium', '2'],
    ['Word Ladder II', 'Hard', ''],
    ['Bus Routes', 'Hard', '']
  ]],
  [57, '57. Minimum Spanning Tree', [
    ['Connecting Cities With Minimum Cost', 'Medium', ''],
    ['Min Cost to Connect All Points', 'Medium', '12'],
    ['Optimize Water Distribution in a Village', 'Hard', '']
  ]],
  [58, '58. Bridges and Articulation Points', [
    ['Critical Connections in a Network', 'Hard', ''],
    ['Find Critical and Pseudo-Critical Edges in Minimum Spanning Tree', 'Hard', '2']
  ]],
  [59, '59. Sorting-Based Greedy', [
    ['Assign Cookies', 'Easy', ''],
    ['Lemonade Change', 'Easy', '2'],
    ['Queue Reconstruction by Height', 'Medium', ''],
    ['Two City Scheduling', 'Medium', ''],
    ['Hand of Straights', 'Medium', '12'],
    ['Merge Triplets to Form Target Triplet', 'Medium', '12'],
    ['Sort an Array', 'Medium', '2'],
    ['Candy', 'Hard', '2']
  ]],
  [60, '60. Interval Merging/Scheduling', [
    ['Meeting Rooms', 'Easy', 'B12'],
    ['Divide Intervals Into Minimum Number of Groups', 'Medium', ''],
    ['Insert Interval', 'Medium', 'B1236'],
    ['Merge Intervals', 'Medium', 'B1236'],
    ['Non-overlapping Intervals', 'Medium', 'B12']
  ]],
  [61, '61. Jump Game Reachability/Minimization', [
    ['Jump Game II', 'Medium', '126'],
    ['Jump Game', 'Medium', 'B1236']
  ]],
  [62, '62. Buy/Sell Stock', [
    ['Best Time to Buy and Sell Stock', 'Easy', 'B1236'],
    ['Best Time to Buy and Sell Stock II', 'Medium', '26']
  ]],
  [63, '63. Task Scheduling', [
    ['Reorganize String', 'Medium', '2'],
    ['Task Scheduler', 'Medium', '1236'],
    ['Distant Barcodes', 'Medium', ''],
    ['Dota2 Senate', 'Medium', '2']
  ]],
  [64, '64. Gas Station Circuit', [
    ['Gas Station', 'Medium', '1236']
  ]],
  [65, '65. Line Sweep', [
    ['Interval List Intersections', 'Medium', ''],
    ['Partition Labels', 'Medium', '12'],
    ['Car Pooling', 'Medium', '2'],
    ['Employee Free Time', 'Hard', '']
  ]],
  [66, '66. Subsets', [
    ['Sum of All Subset XOR Totals', 'Easy', '2'],
    ['Combinations', 'Medium', '26'],
    ['Letter Combinations of a Phone Number', 'Medium', '1236'],
    ['Subsets', 'Medium', '1236'],
    ['Subsets II', 'Medium', '126']
  ]],
  [67, '67. Permutations', [
    ['Permutations', 'Medium', '1236'],
    ['Next Permutation', 'Medium', '6'],
    ['Permutations II', 'Medium', '2'],
    ['Permutation Sequence', 'Hard', '']
  ]],
  [68, '68. Combination Sum', [
    ['Combination Sum', 'Medium', 'B1236'],
    ['Combination Sum II', 'Medium', '126'],
    ['Partition to K Equal Sum Subsets', 'Medium', '2']
  ]],
  [69, '69. Parentheses Generation', [
    ['Generate Parentheses', 'Medium', '1236'],
    ['Remove Invalid Parentheses', 'Hard', '6']
  ]],
  [70, '70. Word Search/Grid Path', [
    ['Check if Word Can Be Placed In Crossword', 'Medium', ''],
    ['Word Search', 'Medium', 'B1236'],
    ['Word Search II', 'Hard', 'B126']
  ]],
  [71, '71. Palindrome Partitioning', [
    ['Palindrome Partitioning', 'Medium', '126'],
    ['Pseudo-Palindromic Paths in a Binary Tree', 'Medium', '6'],
    ['Palindrome Partitioning II', 'Hard', '']
  ]],
  [72, '72. N-Queens/Constraint Satisfaction', [
    ['Matchsticks to Square', 'Medium', '2'],
    ['Sudoku Solver', 'Hard', '6'],
    ['N-Queens', 'Hard', '126'],
    ['N-Queens II', 'Hard', '2']
  ]],
  [73, '73. Fibonacci Style', [
    ['Climbing Stairs', 'Easy', 'B1236'],
    ['Min Cost Climbing Stairs', 'Easy', '126'],
    ['Fibonacci Number', 'Easy', ''],
    ['N-th Tribonacci Number', 'Easy', '2'],
    ['House Robber III', 'Medium', '2'],
    ['House Robber II', 'Medium', 'B12'],
    ['Delete and Earn', 'Medium', ''],
    ['Decode Ways', 'Medium', 'B1236'],
    ['House Robber', 'Medium', 'B1236'],
    ['Integer Break', 'Medium', '2'],
    ['Stone Game III', 'Hard', '2']
  ]],
  [74, '74. Kadane Max/Min Subarray', [
    ['Maximum Subarray', 'Medium', 'B1236'],
    ['Maximum Sum Circular Subarray', 'Medium', '2'],
    ['Maximum Absolute Sum of Any Subarray', 'Medium', ''],
    ['Maximum Product Subarray', 'Medium', 'B1236']
  ]],
  [75, '75. Unique Paths', [
    ['Triangle', 'Medium', ''],
    ['Unique Paths II', 'Medium', '2'],
    ['Minimum Path Sum', 'Medium', '26'],
    ['Count Square Submatrices with All Ones', 'Medium', ''],
    ['Unique Paths', 'Medium', 'B1236'],
    ['Minimum Falling Path Sum', 'Medium', ''],
    ['Maximal Square', 'Medium', ''],
    ['Interleaving String', 'Medium', '12'],
    ['Longest Increasing Path in a Matrix', 'Hard', '12']
  ]],
  [76, '76. 0/1 Knapsack', [
    ['Target Sum', 'Medium', '126'],
    ['Partition Equal Subset Sum', 'Medium', '1236'],
    ['Last Stone Weight II', 'Medium', '2']
  ]],
  [77, '77. Coin Change', [
    ['Coin Change', 'Medium', 'B1236'],
    ['Coin Change II', 'Medium', '126'],
    ['Combination Sum IV', 'Medium', '2'],
    ['Perfect Squares', 'Medium', '2']
  ]],
  [78, '78. Longest Common Subsequence', [
    ['Longest Common Subsequence', 'Medium', 'B1236'],
    ['Shortest Common Supersequence', 'Hard', ''],
    ['Minimum Insertion Steps to Make a String Palindrome', 'Hard', ''],
    ['Distinct Subsequences', 'Hard', '12']
  ]],
  [79, '79. Word Break', [
    ['Word Break', 'Medium', 'B1236'],
    ['Word Break II', 'Hard', '2']
  ]],
  [80, '80. Longest Increasing Subsequence', [
    ['Longest Increasing Subsequence', 'Medium', 'B1236'],
    ['Longest Increasing Subsequence II', 'Hard', ''],
    ['Minimum Number of Removals to Make Mountain Array', 'Hard', ''],
    ['Russian Doll Envelopes', 'Hard', '']
  ]],
  [81, '81. Stock Problems', [
    ['Best Time to Buy and Sell Stock', 'Easy', 'B1236'],
    ['Best Time to Buy and Sell Stock II', 'Medium', '26'],
    ['Best Time to Buy and Sell Stock with Cooldown', 'Medium', '12'],
    ['Best Time to Buy and Sell Stock IV', 'Hard', ''],
    ['Best Time to Buy and Sell Stock III', 'Hard', '']
  ]],
  [82, '82. Edit Distance', [
    ['Delete Operation for Two Strings', 'Medium', ''],
    ['Edit Distance', 'Medium', '126'],
    ['Minimum ASCII Delete Sum for Two Strings', 'Medium', ''],
    ['Regular Expression Matching', 'Hard', '12']
  ]],
  [83, '83. Interval DP', [
    ['Stone Game', 'Medium', '2'],
    ['Stone Game II', 'Medium', '2'],
    ['Remove Boxes', 'Hard', ''],
    ['Burst Balloons', 'Hard', '12']
  ]],
  [84, '84. Catalan Numbers', [
    ['Unique Binary Search Trees II', 'Medium', ''],
    ['Unique Binary Search Trees', 'Medium', ''],
    ['Different Ways to Add Parentheses', 'Medium', '']
  ]],
  [85, '85. Anagram Check', [
    ['Valid Anagram', 'Easy', 'B1236'],
    ['Group Anagrams', 'Medium', 'B1236']
  ]],
  [86, '86. Palindrome Check', [
    ['Valid Palindrome II', 'Easy', '26'],
    ['Valid Palindrome', 'Easy', 'B1236'],
    ['Palindrome Number', 'Easy', '6']
  ]],
  [87, '87. Repeated Substring Detection', [
    ['Find the Index of the First Occurrence in a String', 'Easy', '6'],
    ['Repeated Substring Pattern', 'Easy', '6'],
    ['Greatest Common Divisor of Strings', 'Easy', '2'],
    ['Repeated String Match', 'Medium', '6']
  ]],
  [88, '88. Naive/KMP/Rabin-Karp Search', [
    ['Rotate String', 'Easy', '6'],
    ['Find the Index of the First Occurrence in a String', 'Easy', '6'],
    ['Longest Common Prefix', 'Easy', '2'],
    ['Repeated String Match', 'Medium', '6'],
    ['Find Beautiful Indices in the Given Array II', 'Hard', '6'],
    ['Shortest Palindrome', 'Hard', '6']
  ]],
  [89, '89. Integer and Roman Conversion', [
    ['Roman to Integer', 'Easy', '236'],
    ['Excel Sheet Column Title', 'Easy', '2'],
    ['String to Integer (atoi)', 'Medium', '36'],
    ['Integer to Roman', 'Medium', '6']
  ]],
  [90, '90. Multiply Strings', [
    ['Add Strings', 'Easy', '6'],
    ['Add Binary', 'Easy', '26'],
    ['Multiply Strings', 'Medium', '126']
  ]],
  [91, '91. Power of Two/Four', [
    ['Power of Four', 'Easy', ''],
    ['Power of Two', 'Easy', '36'],
    ['Pow(x, n)', 'Medium', '12'],
    ['Bitwise AND of Numbers Range', 'Medium', '2'],
    ['Minimum Array End', 'Medium', '2']
  ]],
  [92, '92. Bitwise AND - Set Bit Count', [
    ['Power of Two', 'Easy', '36'],
    ['Number of 1 Bits', 'Easy', 'B1236'],
    ['Reverse Bits', 'Easy', 'B12']
  ]],
  [93, '93. Bitwise XOR - Single/Missing Number', [
    ['Single Number', 'Easy', '1236'],
    ['Find the Difference', 'Easy', ''],
    ['Missing Number', 'Easy', 'B1236'],
    ['Single Number II', 'Medium', '6'],
    ['Sum of Two Integers', 'Medium', 'B12']
  ]],
  [94, '94. Bitwise DP - Counting Bits', [
    ['Counting Bits', 'Easy', 'B1236'],
    ['Parallel Courses', 'Medium', '']
  ]],
  [95, '95. General Design', [
    ['Moving Average from Data Stream', 'Easy', '6'],
    ['Design HashMap', 'Easy', '26'],
    ['Design Compressed String Iterator', 'Easy', ''],
    ['Logger Rate Limiter', 'Easy', ''],
    ['Implement Stack using Queues', 'Easy', '2'],
    ['Implement Queue using Stacks', 'Easy', '26'],
    ['Design Circular Queue', 'Medium', '2'],
    ['Min Stack', 'Medium', '1236'],
    ['Tweet Counts Per Frequency', 'Medium', ''],
    ['Encode and Decode Strings', 'Medium', 'B12'],
    ['Design Most Recently Used Queue', 'Medium', ''],
    ['Design Hit Counter', 'Medium', ''],
    ['Design a Stack With Increment Operation', 'Medium', ''],
    ['Flatten Nested List Iterator', 'Medium', ''],
    ['Detect Squares', 'Medium', '12'],
    ['Flatten 2D Vector', 'Medium', ''],
    ['Smallest Number in Infinite Set', 'Medium', ''],
    ['Snapshot Array', 'Medium', ''],
    ['Stock Price Fluctuation', 'Medium', ''],
    ['Product of the Last K Numbers', 'Medium', '6'],
    ['Time Based Key-Value Store', 'Medium', '126'],
    ['Design Phone Directory', 'Medium', ''],
    ['Design Snake Game', 'Medium', ''],
    ['RLE Iterator', 'Medium', ''],
    ['LRU Cache', 'Medium', '126'],
    ['Insert Delete GetRandom O(1)', 'Medium', ''],
    ['Design Circular Deque', 'Medium', ''],
    ['LFU Cache', 'Hard', '2'],
    ['Find Median from Data Stream', 'Hard', 'B1236'],
    ["All O'one Data Structure", 'Hard', ''],
    ['Design a Text Editor', 'Hard', ''],
    ['Design Search Autocomplete System', 'Hard', ''],
    ['Range Module', 'Hard', '']
  ]],
  [96, '96. Tries', [
    ['Longest Word in Dictionary', 'Easy', ''],
    ['Implement Trie (Prefix Tree)', 'Medium', 'B126'],
    ['Design Add and Search Words Data Structure', 'Medium', 'B126'],
    ['Replace Words', 'Medium', ''],
    ['Extra Characters in a String', 'Medium', '2'],
    ['Design Search Autocomplete System', 'Hard', ''],
    ['Word Squares', 'Hard', ''],
    ['Prefix and Suffix Search', 'Hard', '']
  ]],
  [97, '97. Fenwick Tree - Prefix Queries/Inversions', [
    ['Design Most Recently Used Queue', 'Medium', ''],
    ['Longest Increasing Subsequence II', 'Hard', '']
  ]],
  [98, '98. Segment Tree - Range Sum/Point Update', [
    ['Longest Increasing Subsequence II', 'Hard', ''],
    ['Range Module', 'Hard', '']
  ]]
];

const LC_SLUG_OVERRIDES = {
  "all o'one data structure": 'all-oone-data-structure',
  "longest subarray of 1's after deleting one element": 'longest-subarray-of-1s-after-deleting-one-element',
  'insert delete getrandom o(1)': 'insert-delete-getrandom-o1',
  'pow(x, n)': 'powx-n',
  'sqrt(x)': 'sqrtx',
  'string to integer (atoi)': 'string-to-integer-atoi',
  'implement trie (prefix tree)': 'implement-trie-prefix-tree',
  'n-th tribonacci number': 'n-th-tribonacci-number',
  'find k-th smallest pair distance': 'find-k-th-smallest-pair-distance'
};

const SHEETS = [
  {
    flag: '2',
    catMatch: /neetcode[\s-]*250/i,
    fallbackSlug: 'neetcode-250-sheet',
    title: 'NeetCode 250 Pattern-Wise Sheet',
    summary: 'Practice 250 curated NeetCode problems organized across 15 DSA pattern families and 92 sub-patterns.',
    order: 3,
    expectedSlots: 277
  },
  {
    flag: '1',
    catMatch: /neetcode[\s-]*150/i,
    fallbackSlug: 'neetcode-150-sheet',
    title: 'NeetCode 150 Pattern-Wise Sheet',
    summary: 'Practice 150 essential NeetCode coding interview questions organized across 15 DSA pattern families and 85 sub-patterns.',
    order: 4,
    expectedSlots: 169
  },
  {
    flag: 'B',
    catMatch: /blind[\s-]*75/i,
    fallbackSlug: 'blind-75-sheet',
    title: 'Blind 75 Pattern-Wise Sheet',
    summary: 'Practice the classic Blind 75 coding interview questions grouped by 15 DSA pattern families and 53 sub-patterns.',
    order: 5,
    expectedSlots: 87
  },
  {
    flag: '6',
    catMatch: /60[\s-]*day/i,
    fallbackSlug: '60-day-dsa-sheet',
    title: '60-Day DSA Pattern-Wise Plan',
    summary: 'Structured 60-day interview preparation sheet covering 200 unique DSA problems across 15 pattern families and 87 sub-patterns.',
    order: 6,
    expectedSlots: 236
  },
  {
    flag: '3',
    catMatch: /30[\s-]*day/i,
    fallbackSlug: '30-day-dsa-sheet',
    title: '30-Day DSA Pattern-Wise Plan',
    summary: 'Focused 30-day sprint sheet covering 100 high-frequency DSA problems across 15 pattern families and 74 sub-patterns.',
    order: 7,
    expectedSlots: 122
  }
];

const familyForPattern = (num) => {
  const f = FAMILIES.find((x) => num >= x.min && num <= x.max);
  return f ? f.name : 'DSA Patterns';
};

const normKey = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');

const titleToLcSlug = (title) => {
  const key = normKey(title);
  if (LC_SLUG_OVERRIDES[key]) return LC_SLUG_OVERRIDES[key];
  return key
    .replace(/'/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
};

const buildProblemsForFlag = (flag, linkLookup) => {
  const problems = [];
  const usedPids = new Set();

  for (const [patNum, subtopic, rows] of MASTER_PATTERNS) {
    const family = familyForPattern(patNum);
    for (const [title, difficulty, flags] of rows) {
      if (!flags.includes(flag)) continue;

      const existing = linkLookup.get(normKey(title));
      const lcSlug = titleToLcSlug(title);
      const basePid = (existing && existing.pid) || lcSlug;
      const pid = usedPids.has(basePid) ? `${basePid}-p${patNum}` : basePid;
      usedPids.add(pid);

      const link =
        (existing && existing.link) || `https://leetcode.com/problems/${lcSlug}/`;

      problems.push({
        pid,
        title,
        topic: subtopic,
        topics: [subtopic],
        family,
        subtopic,
        difficulty,
        link,
        note: ''
      });
    }
  }
  return problems;
};

const run = async () => {
  if (!process.env.MONGO_URI) {
    throw new Error('MONGO_URI is missing in .env');
  }

  await mongoose.connect(process.env.MONGO_URI);
  console.log('Connected to MongoDB');

  try {
    const categories = await PrepCategory.find({}).lean();
    const existingPatternDoc = await PrepItem.findOne({ category: 'dsa-pattern-wise' }).lean();

    const linkLookup = new Map();
    if (existingPatternDoc && Array.isArray(existingPatternDoc.problems)) {
      for (const p of existingPatternDoc.problems) {
        if (p && p.title) {
          linkLookup.set(normKey(p.title), { pid: p.pid || '', link: p.link || '' });
        }
      }
      console.log(`Loaded ${linkLookup.size} existing problem links from dsa-pattern-wise`);
    }

    for (const sheet of SHEETS) {
      const matchedCat = categories.find(
        (c) => sheet.catMatch.test(c.name || '') || sheet.catMatch.test(c.slug || '')
      );
      if (!matchedCat) {
        console.warn(`[SKIP] Category not found in MongoDB for "${sheet.title}" (pattern: ${sheet.catMatch})`);
        continue;
      }

      const problems = buildProblemsForFlag(sheet.flag, linkLookup);
      const uniqueCount = new Set(problems.map((p) => normKey(p.title))).size;

      if (problems.length !== sheet.expectedSlots) {
        console.warn(
          `[WARN] ${sheet.title}: built ${problems.length} slots (expected ${sheet.expectedSlots})`
        );
      }

      const existingItem = await PrepItem.findOne({
        $or: [{ category: matchedCat.slug }, { slug: sheet.fallbackSlug }]
      });

      if (existingItem) {
        existingItem.title = sheet.title;
        existingItem.category = matchedCat.slug;
        existingItem.itemType = 'sheet';
        existingItem.summary = sheet.summary;
        existingItem.problems = problems;
        await existingItem.save();
        console.log(
          `[UPDATED] ${sheet.title} -> category="${matchedCat.slug}" (slug="${existingItem.slug}") | ${problems.length} slots (${uniqueCount} unique)`
        );
      } else {
        const created = await PrepItem.create({
          title: sheet.title,
          slug: sheet.fallbackSlug,
          category: matchedCat.slug,
          itemType: 'sheet',
          companyName: '',
          logoUrl: '',
          summary: sheet.summary,
          content: '',
          problems,
          order: sheet.order
        });
        console.log(
          `[CREATED] ${sheet.title} -> category="${matchedCat.slug}" (slug="${created.slug}") | ${problems.length} slots (${uniqueCount} unique)`
        );
      }
    }
  } finally {
    await mongoose.disconnect();
  }

  console.log('Done.');
};

run().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
