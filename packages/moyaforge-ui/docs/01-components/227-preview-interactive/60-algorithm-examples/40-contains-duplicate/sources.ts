export const annotatedFiles = {
  "Solution.cs": `public class Solution {
    public bool HasDuplicate(int[] nums) {
        if (nums.Length < 2) return false; /* @step:guard */
        HashSet<int> seen = new(); /* @step:initialize */
        foreach (int num in nums) /* @step:iterate */
        {
            if (!seen.Add(num)) /* @step:add */
            {
                return true; /* @step:duplicate */
            }
        }
        return false; /* @step:unique */
    }
}`,
};
