package main

import (
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

const (
	listenAddr = ":18787"
	socksPort  = 10808
)

type ServerConfig struct {
	ID             string `json:"id"`
	Name           string `json:"name"`
	Protocol       string `json:"protocol"`
	Address        string `json:"address"`
	Port           int    `json:"port"`
	UUIDOrPassword string `json:"uuidOrPassword"`
	RawLink        string `json:"rawLink"`
	Extra          any    `json:"extra,omitempty"`
}

type Status struct {
	Connected bool   `json:"connected"`
	ServerID  string `json:"serverId,omitempty"`
	Since     string `json:"since,omitempty"`
	Error     string `json:"error,omitempty"`
}

type Tunnel struct {
	mu          sync.Mutex
	xrayBin     string
	configDir   string
	cmd         *exec.Cmd
	serverID    string
	connectedAt time.Time
}

func findXray() string {
	candidates := []string{
		filepath.Join(filepath.Dir(os.Args[0]), "xray-core", "xray"),
		"/media/developer/apps/usr/palm/services/com.example.v2rayapp.service/xray-core/xray",
		"/var/lib/webosbrew/xray",
	}
	for _, p := range candidates {
		if _, err := os.Stat(p); err == nil {
			return p
		}
	}
	return ""
}

func buildStreamSettings(extra map[string]any) map[string]any {
	network := "tcp"
	security := "none"

	if v, ok := extra["net"]; ok && v != "" {
		network = fmt.Sprint(v)
	}
	if v, ok := extra["type"]; ok && v != "" {
		network = fmt.Sprint(v)
	}
	tls := fmt.Sprint(extra["tls"])
	securityStr := fmt.Sprint(extra["security"])
	if tls == "tls" || tls == "1" || securityStr == "tls" {
		security = "tls"
	}

	ss := map[string]any{
		"network":  network,
		"security": security,
	}

	if security == "tls" {
		tlsSettings := map[string]any{
			"allowInsecure": false,
		}
		if sni, ok := extra["sni"]; ok && sni != "" {
			tlsSettings["serverName"] = sni
		} else if host, ok := extra["host"]; ok && host != "" {
			tlsSettings["serverName"] = host
		}
		if fp, ok := extra["fp"]; ok && fp != "" {
			tlsSettings["fingerprint"] = fp
		}
		ss["tlsSettings"] = tlsSettings
	}

	if securityStr == "reality" {
		ss["security"] = "reality"
		ss["realitySettings"] = map[string]any{
			"serverName":  fmt.Sprint(extra["sni"]),
			"publicKey":   fmt.Sprint(extra["pbk"]),
			"shortId":     fmt.Sprint(extra["sid"]),
			"fingerprint": "chrome",
		}
		if fp, ok := extra["fp"]; ok && fp != "" {
			ss["realitySettings"].(map[string]any)["fingerprint"] = fp
		}
	}

	if network == "ws" {
		wsSettings := map[string]any{
			"path": "/",
		}
		if path, ok := extra["path"]; ok && path != "" {
			wsSettings["path"] = path
		}
		if host, ok := extra["host"]; ok && host != "" {
			wsSettings["headers"] = map[string]any{"Host": host}
		}
		ss["wsSettings"] = wsSettings
	}

	if network == "grpc" {
		serviceName := ""
		if sn, ok := extra["serviceName"]; ok && sn != "" {
			serviceName = fmt.Sprint(sn)
		} else if path, ok := extra["path"]; ok && path != "" {
			serviceName = fmt.Sprint(path)
		}
		ss["grpcSettings"] = map[string]any{
			"serviceName": serviceName,
		}
	}

	if network == "kcp" || network == "mkcp" {
		if headerType, ok := extra["headerType"]; ok && headerType != "" {
			ss["kcpSettings"] = map[string]any{
				"header": map[string]any{
					"type": headerType,
				},
			}
		}
	}

	return ss
}

func (t *Tunnel) buildXrayConfig(sc ServerConfig) (map[string]any, error) {
	outbounds := []map[string]any{
		{
			"protocol": sc.Protocol,
			"settings": map[string]any{},
			"tag":      "proxy",
		},
	}

	extra, _ := sc.Extra.(map[string]any)

	outbounds[0]["streamSettings"] = buildStreamSettings(extra)

	switch sc.Protocol {
	case "VLESS", "vless":
		user := map[string]any{
			"id":         sc.UUIDOrPassword,
			"encryption": "none",
		}
		if extra != nil {
			if flow, ok := extra["flow"]; ok && flow != "" {
				user["flow"] = flow
			}
		}
		outbounds[0]["protocol"] = "vless"
		outbounds[0]["settings"] = map[string]any{
			"vnext": []map[string]any{
				{
					"address": sc.Address,
					"port":    sc.Port,
					"users":   []map[string]any{user},
				},
			},
		}
	case "VMESS", "vmess":
		user := map[string]any{
			"id":       sc.UUIDOrPassword,
			"security": "auto",
		}
		if extra != nil {
			if aid, ok := extra["aid"]; ok && aid != "" {
				user["alterId"] = parseInt(fmt.Sprint(aid))
			}
		}
		outbounds[0]["protocol"] = "vmess"
		outbounds[0]["settings"] = map[string]any{
			"vnext": []map[string]any{
				{
					"address": sc.Address,
					"port":    sc.Port,
					"users":   []map[string]any{user},
				},
			},
		}
	case "TROJAN", "trojan":
		outbounds[0]["protocol"] = "trojan"
		outbounds[0]["settings"] = map[string]any{
			"servers": []map[string]any{
				{
					"address":  sc.Address,
					"port":     sc.Port,
					"password": sc.UUIDOrPassword,
				},
			},
		}
		if extra == nil {
			outbounds[0]["streamSettings"] = buildStreamSettings(map[string]any{"security": "tls"})
		} else {
			extra["security"] = "tls"
			outbounds[0]["streamSettings"] = buildStreamSettings(extra)
		}
	case "SHADOWSOCKS", "shadowsocks":
		method := "chacha20-poly1305"
		if extra != nil {
			if m, ok := extra["method"]; ok && m != "" {
				method = fmt.Sprint(m)
			}
		}
		outbounds[0]["protocol"] = "shadowsocks"
		outbounds[0]["settings"] = map[string]any{
			"servers": []map[string]any{
				{
					"address":  sc.Address,
					"port":     sc.Port,
					"method":   method,
					"password": sc.UUIDOrPassword,
				},
			},
		}
	default:
		return nil, fmt.Errorf("unsupported protocol: %s", sc.Protocol)
	}

	cfg := map[string]any{
		"log": map[string]any{
			"loglevel": "warning",
		},
		"inbounds": []map[string]any{
			{
				"listen":   "127.0.0.1",
				"port":     socksPort,
				"protocol": "socks",
				"settings": map[string]any{
					"udp": true,
				},
				"tag": "socks-in",
			},
		},
		"outbounds": append(outbounds, map[string]any{
			"protocol": "freedom",
			"tag":      "direct",
		}, map[string]any{
			"protocol": "blackhole",
			"tag":      "block",
		}),
		"routing": map[string]any{
			"domainStrategy": "AsIs",
		},
	}

	return cfg, nil
}

func parseInt(s string) int {
	var n int
	fmt.Sscanf(s, "%d", &n)
	return n
}

func (t *Tunnel) writeConfig(cfg map[string]any) (string, error) {
	if err := os.MkdirAll(t.configDir, 0755); err != nil {
		return "", err
	}
	path := filepath.Join(t.configDir, "config.json")
	f, err := os.Create(path)
	if err != nil {
		return "", err
	}
	defer f.Close()
	enc := json.NewEncoder(f)
	enc.SetIndent("", "  ")
	if err := enc.Encode(cfg); err != nil {
		return "", err
	}
	return path, nil
}

func (t *Tunnel) Start(sc ServerConfig) error {
	t.mu.Lock()
	defer t.mu.Unlock()

	if t.cmd != nil && t.cmd.Process != nil {
		t.stopLocked()
	}

	bin := t.xrayBin
	if bin == "" {
		bin = findXray()
	}
	if bin == "" {
		return fmt.Errorf("xray binary not found")
	}

	cfg, err := t.buildXrayConfig(sc)
	if err != nil {
		return err
	}

	cfgPath, err := t.writeConfig(cfg)
	if err != nil {
		return fmt.Errorf("write config: %w", err)
	}

	cmd := exec.Command(bin, "run", "-c", cfgPath)
	stderr, err := cmd.StderrPipe()
	if err != nil {
		return fmt.Errorf("stderr pipe: %w", err)
	}
	stdout, err := cmd.StdoutPipe()
	if err != nil {
		return fmt.Errorf("stdout pipe: %w", err)
	}

	if err := cmd.Start(); err != nil {
		return fmt.Errorf("start xray: %w", err)
	}

	go func() {
		io.Copy(log.Writer(), stderr)
	}()
	go func() {
		io.Copy(log.Writer(), stdout)
	}()

	t.cmd = cmd
	t.serverID = sc.ID
	t.connectedAt = time.Now()

	go func() {
		cmd.Wait()
		t.mu.Lock()
		if t.cmd == cmd {
			t.cmd = nil
			t.serverID = ""
		}
		t.mu.Unlock()
	}()

	return nil
}

func (t *Tunnel) stopLocked() {
	if t.cmd == nil || t.cmd.Process == nil {
		return
	}
	proc := t.cmd.Process
	done := make(chan struct{})
	go func() {
		t.cmd.Wait()
		close(done)
	}()
	proc.Signal(os.Interrupt)
	select {
	case <-done:
	case <-time.After(3 * time.Second):
		proc.Kill()
		<-done
	}
	t.cmd = nil
	t.serverID = ""
}

func (t *Tunnel) Stop() {
	t.mu.Lock()
	defer t.mu.Unlock()
	t.stopLocked()
}

func (t *Tunnel) GetStatus() Status {
	t.mu.Lock()
	defer t.mu.Unlock()
	if t.cmd != nil && t.cmd.Process != nil && t.cmd.ProcessState == nil {
		status := Status{
			Connected: true,
			ServerID:  t.serverID,
		}
		if !t.connectedAt.IsZero() {
			status.Since = t.connectedAt.Format(time.RFC3339)
		}
		return status
	}
	return Status{Connected: false}
}

func main() {
	log.SetFlags(log.Ldate | log.Ltime | log.Lshortfile)

	configDir := os.Getenv("TUNNEL_CONFIG_DIR")
	if configDir == "" {
		configDir = "/var/lib/webosbrew/v2rayapp-tunnel"
	}

	tunnel := &Tunnel{
		xrayBin:   findXray(),
		configDir: configDir,
	}

	if tunnel.xrayBin == "" {
		log.Println("WARNING: xray binary not found. Install xray-core to use the tunnel.")
	} else {
		log.Printf("xray binary: %s", tunnel.xrayBin)
	}

	mux := http.NewServeMux()

	mux.HandleFunc("/status", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, tunnel.GetStatus())
	})

	mux.HandleFunc("/connect", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			http.Error(w, `{"error":"method not allowed"}`, http.StatusMethodNotAllowed)
			return
		}
		var req struct {
			Server ServerConfig `json:"server"`
		}
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			writeJSON(w, map[string]string{"error": "invalid json: " + err.Error()})
			return
		}
		if err := tunnel.Start(req.Server); err != nil {
			writeJSON(w, map[string]string{"error": err.Error()})
			return
		}
		writeJSON(w, map[string]any{"connected": true, "serverId": req.Server.ID})
	})

	mux.HandleFunc("/disconnect", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			http.Error(w, `{"error":"method not allowed"}`, http.StatusMethodNotAllowed)
			return
		}
		tunnel.Stop()
		writeJSON(w, map[string]bool{"connected": false})
	})

	mux.HandleFunc("/subscription", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet {
			http.Error(w, `{"error":"method not allowed"}`, http.StatusMethodNotAllowed)
			return
		}
		url := r.URL.Query().Get("url")
		if url == "" {
			writeJSON(w, map[string]string{"error": "missing-url"})
			return
		}
		client := &http.Client{Timeout: 10 * time.Second}
		resp, err := client.Get(url)
		if err != nil {
			writeJSON(w, map[string]string{"error": err.Error()})
			return
		}
		defer resp.Body.Close()
		body, err := io.ReadAll(resp.Body)
		if err != nil {
			writeJSON(w, map[string]string{"error": err.Error()})
			return
		}
		decoded := string(body)
		if b, decErr := decodeBase64(decoded); decErr == nil && looksLikeLink(b) {
			decoded = b
		}
		links := parseLinks(decoded)
		writeJSON(w, map[string][]string{"links": links})
	})

	mux.HandleFunc("/ping", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			http.Error(w, `{"error":"method not allowed"}`, http.StatusMethodNotAllowed)
			return
		}
		var req struct {
			Address string `json:"address"`
			Port    int    `json:"port"`
		}
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			writeJSON(w, map[string]string{"error": "invalid json"})
			return
		}
		start := time.Now()
		conn, err := net.DialTimeout("tcp", net.JoinHostPort(req.Address, fmt.Sprintf("%d", req.Port)), 5*time.Second)
		if err != nil {
			writeJSON(w, map[string]any{"ok": false, "error": err.Error()})
			return
		}
		conn.Close()
		writeJSON(w, map[string]any{"ok": true, "latencyMs": int(time.Since(start).Milliseconds())})
	})

	addr := os.Getenv("TUNNEL_LISTEN")
	if addr == "" {
		addr = listenAddr
	}

	log.Printf("tunnel-service listening on %s", addr)
	if err := http.ListenAndServe(addr, mux); err != nil {
		log.Fatal(err)
	}
}

func writeJSON(w http.ResponseWriter, v any) {
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(v)
}

func decodeBase64(s string) (string, error) {
	b, err := base64.StdEncoding.DecodeString(s)
	if err != nil {
		b, err = base64.URLEncoding.DecodeString(s)
	}
	if err != nil {
		return "", err
	}
	return string(b), nil
}

func looksLikeLink(s string) bool {
	return strings.HasPrefix(s, "vless://") ||
		strings.HasPrefix(s, "vmess://") ||
		strings.HasPrefix(s, "trojan://")
}

func parseLinks(s string) []string {
	var out []string
	for _, line := range strings.Split(s, "\n") {
		line = strings.TrimSpace(line)
		if looksLikeLink(line) {
			out = append(out, line)
		}
	}
	return out
}
