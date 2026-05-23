import { useState, useEffect } from "react";
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { formatDistanceToNow, shortAddr, formatUSDC } from "./utils";
import { parseEther } from "viem";

const ADDR = import.meta.env.VITE_CONTRACT_ADDRESS as `0x${string}`;
const ABI = [
  { name: "nudge", type: "function", stateMutability: "payable", inputs: [{ name: "to", type: "address" }, { name: "message", type: "string" }, { name: "tag", type: "string" }], outputs: [{ name: "", type: "uint256" }] },
  { name: "reply", type: "function", stateMutability: "nonpayable", inputs: [{ name: "id", type: "uint256" }, { name: "replyMsg", type: "string" }], outputs: [] },
  { name: "getNudge", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ name: "from", type: "address" }, { name: "to", type: "address" }, { name: "message", type: "string" }, { name: "tag", type: "string" }, { name: "tip", type: "uint256" }, { name: "replied", type: "bool" }, { name: "replyMsg", type: "string" }, { name: "timestamp", type: "uint256" }, { name: "repliedAt", type: "uint256" }] },
  { name: "getSentIds", type: "function", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "uint256[]" }] },
  { name: "getInboxIds", type: "function", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "uint256[]" }] },
  { name: "total", type: "function", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "uint256" }] },
] as const;

const ACCENT = "#67e8f9";
const TAGS = ["👋 Hey", "❓ Question", "⚡ Reminder", "🎉 Congrats", "🤔 Check in", "💡 Idea", "📞 Call me"];

function NudgeCard({ id, address, onRefetch }: { id: bigint; address: string; onRefetch: () => void }) {
  const { data: nudge, refetch } = useReadContract({ address: ADDR, abi: ABI, functionName: "getNudge", args: [id] });
  const { writeContract, isPending } = useWriteContract();
  const [replyText, setReplyText] = useState("");
  const [txHash, setTxHash] = useState<`0x${string}` | undefined>();
  const { isSuccess } = useWaitForTransactionReceipt({ hash: txHash });
  useEffect(() => { if (isSuccess) { refetch(); onRefetch(); setReplyText(""); } }, [isSuccess]);
  if (!nudge) return null;
  const [from, to, message, tag, tip, replied, replyMsg, timestamp, repliedAt] = nudge as any;
  const isRecipient = to.toLowerCase() === address.toLowerCase();
  return (
    <div style={{ background: "#1e293b", borderRadius: 10, padding: "14px 16px", marginBottom: 10, borderLeft: `3px solid ${ACCENT}` }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
        <div style={{ fontSize: 12, fontWeight: 600, color: ACCENT }}>{tag}</div>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          {tip > 0 && <span style={{ fontSize: 12, color: "#4ade80", fontWeight: 600 }}>💰 {formatUSDC(tip)}</span>}
          <span style={{ fontSize: 11, color: "#475569" }}>{formatDistanceToNow(Number(timestamp))}</span>
        </div>
      </div>
      <div style={{ fontSize: 14, color: "#e2e8f0", marginBottom: 8 }}>{message}</div>
      <div style={{ fontSize: 12, color: "#64748b", marginBottom: 10 }}>
        {isRecipient ? `From ${shortAddr(from)}` : `To ${shortAddr(to)}`}
      </div>
      {replied && (
        <div style={{ background: "#0f172a", borderRadius: 8, padding: "8px 12px", marginBottom: 8, borderLeft: "3px solid #a78bfa" }}>
          <div style={{ fontSize: 11, color: "#64748b", marginBottom: 4 }}>Reply {repliedAt > 0 ? formatDistanceToNow(Number(repliedAt)) : ""}:</div>
          <div style={{ fontSize: 13, color: "#c4b5fd" }}>{replyMsg}</div>
        </div>
      )}
      {isRecipient && !replied && (
        <div style={{ display: "flex", gap: 8 }}>
          <input value={replyText} onChange={e => setReplyText(e.target.value)} placeholder="Reply..." style={{ flex: 1, background: "#0f172a", border: "1px solid #334155", borderRadius: 6, padding: "6px 10px", color: "#e2e8f0", fontSize: 12 }} />
          <button onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "reply", args: [id, replyText] }, { onSuccess: h => setTxHash(h) })} disabled={!replyText || isPending} style={{ padding: "6px 14px", background: ACCENT, color: "#000", border: "none", borderRadius: 6, cursor: "pointer", fontSize: 12, fontWeight: 700 }}>
            {isPending ? "..." : "Reply"}
          </button>
        </div>
      )}
    </div>
  );
}

export default function App() {
  const { address } = useAccount();
  const [tab, setTab] = useState<"inbox" | "sent" | "nudge">("inbox");
  const [to, setTo] = useState("");
  const [message, setMessage] = useState("");
  const [tag, setTag] = useState("👋 Hey");
  const [tip, setTip] = useState("0");
  const [txHash, setTxHash] = useState<`0x${string}` | undefined>();

  const { writeContract, isPending } = useWriteContract();
  const { isSuccess } = useWaitForTransactionReceipt({ hash: txHash });
  const { data: totalData } = useReadContract({ address: ADDR, abi: ABI, functionName: "total" });
  const { data: inboxIds, refetch } = useReadContract({ address: ADDR, abi: ABI, functionName: "getInboxIds", query: { enabled: !!address } });
  const { data: sentIds } = useReadContract({ address: ADDR, abi: ABI, functionName: "getSentIds", query: { enabled: !!address } });

  useEffect(() => { if (isSuccess) { refetch(); setTo(""); setMessage(""); setTip("0"); setTxHash(undefined); setTab("inbox"); } }, [isSuccess]);

  function doNudge() {
    const tipVal = Number(tip) > 0 ? parseEther(tip) : BigInt(0);
    writeContract({ address: ADDR, abi: ABI, functionName: "nudge", args: [to as `0x${string}`, message, tag], value: tipVal }, { onSuccess: h => setTxHash(h) });
  }

  const inbox = (inboxIds as bigint[]) ?? [];
  const sent = (sentIds as bigint[]) ?? [];

  return (
    <div style={{ minHeight: "100vh", background: "#080b14" }}>
      <div style={{ maxWidth: 600, margin: "0 auto", padding: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
          <div>
            <div style={{ fontSize: 22, fontWeight: 700, color: ACCENT }}>👉 NudgeBox</div>
            <div style={{ fontSize: 12, color: "#64748b" }}>{totalData?.toString() ?? "0"} nudges sent</div>
          </div>
          <ConnectButton />
        </div>

        <div style={{ display: "flex", gap: 8, marginBottom: 20 }}>
          {(["inbox", "sent", "nudge"] as const).map(t => (
            <button key={t} onClick={() => setTab(t)} style={{ flex: 1, padding: 8, borderRadius: 8, border: "none", cursor: "pointer", background: tab === t ? ACCENT : "#1e293b", color: tab === t ? "#000" : "#94a3b8", fontWeight: 600, fontSize: 13, textTransform: "capitalize" }}>
              {t === "inbox" ? `📬 Inbox (${inbox.length})` : t === "sent" ? `📤 Sent (${sent.length})` : "👉 Nudge"}
            </button>
          ))}
        </div>

        {tab === "inbox" && (
          <div>
            {!address ? <div style={{ textAlign: "center", color: "#64748b", padding: 40 }}>Connect wallet to see your inbox</div>
              : inbox.length === 0 ? <div style={{ textAlign: "center", color: "#64748b", padding: 40 }}>Inbox empty. No nudges yet!</div>
              : [...inbox].reverse().map(id => <NudgeCard key={id.toString()} id={id} address={address} onRefetch={refetch} />)}
          </div>
        )}

        {tab === "sent" && (
          <div>
            {!address ? <div style={{ textAlign: "center", color: "#64748b", padding: 40 }}>Connect wallet</div>
              : sent.length === 0 ? <div style={{ textAlign: "center", color: "#64748b", padding: 40 }}>You haven't nudged anyone yet</div>
              : [...sent].reverse().map(id => <NudgeCard key={id.toString()} id={id} address={address} onRefetch={refetch} />)}
          </div>
        )}

        {tab === "nudge" && (
          <div style={{ background: "#1e293b", borderRadius: 12, padding: 20 }}>
            {!address ? <div style={{ textAlign: "center", color: "#64748b", padding: 24 }}>Connect wallet first</div> : (
              <>
                <div style={{ marginBottom: 12 }}>
                  <div style={{ color: "#94a3b8", fontSize: 13, marginBottom: 6 }}>To address</div>
                  <input value={to} onChange={e => setTo(e.target.value)} placeholder="0x..." style={{ width: "100%", background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#e2e8f0", fontSize: 13, boxSizing: "border-box" }} />
                </div>
                <div style={{ marginBottom: 12 }}>
                  <div style={{ color: "#94a3b8", fontSize: 13, marginBottom: 6 }}>Tag</div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    {TAGS.map(t => (
                      <button key={t} onClick={() => setTag(t)} style={{ padding: "5px 10px", borderRadius: 14, border: "none", background: tag === t ? ACCENT : "#334155", color: tag === t ? "#000" : "#94a3b8", cursor: "pointer", fontSize: 11, fontWeight: tag === t ? 700 : 400 }}>{t}</button>
                    ))}
                  </div>
                </div>
                <div style={{ marginBottom: 12 }}>
                  <div style={{ color: "#94a3b8", fontSize: 13, marginBottom: 6 }}>Message</div>
                  <textarea value={message} onChange={e => setMessage(e.target.value)} placeholder="What do you want to say?" rows={3} maxLength={280} style={{ width: "100%", background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#e2e8f0", fontSize: 13, resize: "vertical", boxSizing: "border-box" }} />
                </div>
                <div style={{ marginBottom: 18 }}>
                  <div style={{ color: "#94a3b8", fontSize: 13, marginBottom: 6 }}>Tip (USDC) — optional</div>
                  <input value={tip} onChange={e => setTip(e.target.value)} type="number" step="0.001" min="0" placeholder="0 = no tip" style={{ width: "100%", background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#e2e8f0", fontSize: 13, boxSizing: "border-box" }} />
                </div>
                <button onClick={doNudge} disabled={!to || !message || isPending} style={{ width: "100%", padding: 12, background: to && message ? ACCENT : "#334155", color: "#000", border: "none", borderRadius: 8, cursor: to && message ? "pointer" : "not-allowed", fontWeight: 700, fontSize: 15 }}>
                  {isPending ? "Sending..." : isSuccess ? "✅ Sent!" : `👉 Nudge${Number(tip) > 0 ? ` + ${tip} USDC` : ""}`}
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
