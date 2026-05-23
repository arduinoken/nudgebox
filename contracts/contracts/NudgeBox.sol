// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title NudgeBox — On-chain pokes and reminders to other addresses
contract NudgeBox {
    struct Nudge {
        address from;
        address to;
        string message;
        string tag; // "reminder" "checkup" "congrats" "question" etc
        uint256 tip; // optional USDC tip
        bool replied;
        string reply;
        uint256 timestamp;
        uint256 repliedAt;
    }

    Nudge[] public nudges;
    mapping(address => uint256[]) public sent;
    mapping(address => uint256[]) public inbox;
    uint256 public totalNudges;

    event Nudged(uint256 indexed id, address from, address to, string tag, uint256 tip);
    event Replied(uint256 indexed id, address by, string reply);

    function nudge(address to, string calldata message, string calldata tag) external payable returns (uint256) {
        require(to != address(0) && to != msg.sender, "Invalid recipient");
        require(bytes(message).length > 0, "Empty message");
        uint256 id = nudges.length;
        nudges.push(Nudge(msg.sender, to, message, tag, msg.value, false, "", block.timestamp, 0));
        sent[msg.sender].push(id);
        inbox[to].push(id);
        totalNudges++;
        if (msg.value > 0) {
            (bool ok,) = to.call{value: msg.value}("");
            require(ok, "Tip failed");
        }
        emit Nudged(id, msg.sender, to, tag, msg.value);
        return id;
    }

    function reply(uint256 id, string calldata replyMsg) external {
        Nudge storage n = nudges[id];
        require(n.to == msg.sender, "Not recipient");
        require(!n.replied, "Already replied");
        require(bytes(replyMsg).length > 0, "Empty reply");
        n.replied = true;
        n.reply = replyMsg;
        n.repliedAt = block.timestamp;
        emit Replied(id, msg.sender, replyMsg);
    }

    function getNudge(uint256 id) external view returns (
        address from, address to, string memory message, string memory tag,
        uint256 tip, bool replied, string memory replyMsg, uint256 timestamp, uint256 repliedAt
    ) {
        Nudge storage n = nudges[id];
        require(n.from == msg.sender || n.to == msg.sender, "Not yours");
        return (n.from, n.to, n.message, n.tag, n.tip, n.replied, n.reply, n.timestamp, n.repliedAt);
    }

    function getSentIds() external view returns (uint256[] memory) { return sent[msg.sender]; }
    function getInboxIds() external view returns (uint256[] memory) { return inbox[msg.sender]; }
    function total() external view returns (uint256) { return nudges.length; }
}
