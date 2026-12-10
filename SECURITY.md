# Security policy

This is an experimental, unofficial fork. Do not deploy it to production before reviewing and testing the exact revision. Report vulnerabilities through GitHub private vulnerability reporting if available; otherwise open an issue without exploit details or secrets to arrange private contact. Never include API keys, raw logs, internal domains or production configuration in issues or pull requests.

The supported security boundary is the fixed read-only tool inventory, response projection, TLS and credential isolation. A compromised host, malicious upstream, or agent with access to the MCP process credentials is outside that boundary. No guarantee of secret-free arbitrary metadata is made.
