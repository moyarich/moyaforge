type ListNode struct {
    Val string
    Next *ListNode
}
func NewNode(val string) *ListNode {
    node := &ListNode{Val: val} // @step value
    node.Next = nil // @step next
    return node
}
