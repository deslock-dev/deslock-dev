#!/usr/bin/env bash
#
# Prints the KUBE_CONFIG GitHub secret: a kubeconfig for the github-deployer
# account (k8s/rbac/deployer.yaml), base64-encoded on one line.
#
# Usage (with an admin kubeconfig, after applying deployer.yaml):
#   ./k8s/rbac/make-kubeconfig.sh https://<api-server>:6443
#   NAMESPACE=deslock-prod ./k8s/rbac/make-kubeconfig.sh https://<api-server>:6443 | gh secret set KUBE_CONFIG --env production
#   NAMESPACE=deslock-staging    ./k8s/rbac/make-kubeconfig.sh https://<api-server>:6443 | gh secret set KUBE_CONFIG --env staging
#
set -euo pipefail

SERVER="${1:-}"
NAMESPACE="${NAMESPACE:-deslock-prod}"
ACCOUNT="${ACCOUNT:-github-deployer}"

if [ -z "$SERVER" ]; then
    echo "Usage: $0 https://<api-server>:6443" >&2
    exit 1
fi

secret="${ACCOUNT}-token"
context="$(kubectl config current-context 2>/dev/null || echo none)"

# Clear errors before waiting for the token: wrong cluster, missing namespace,
# missing Secret (kubectl talks to the current context, often a local cluster)
if ! kubectl get namespace "$NAMESPACE" >/dev/null 2>&1; then
    if ! kubectl version >/dev/null 2>&1; then
        echo "Cannot reach the cluster of the kubectl context \"$context\": export KUBECONFIG=<admin kubeconfig> first" >&2
    else
        echo "Namespace $NAMESPACE not found in the kubectl context \"$context\": wrong cluster, or apply k8s/cluster/namespaces.yaml and k8s/rbac/deployer.yaml first" >&2
    fi
    exit 1
fi
if ! kubectl -n "$NAMESPACE" get secret "$secret" >/dev/null 2>&1; then
    echo "Secret $NAMESPACE/$secret not found (context \"$context\"): apply k8s/rbac/deployer.yaml first" >&2
    exit 1
fi

# The token is filled in by Kubernetes a moment after the Secret is created
for _ in $(seq 1 30); do
    token="$(kubectl -n "$NAMESPACE" get secret "$secret" -o jsonpath='{.data.token}' 2>/dev/null || true)"
    [ -n "$token" ] && break
    sleep 1
done
if [ -z "${token:-}" ]; then
    echo "Secret $NAMESPACE/$secret has no token: apply k8s/rbac/deployer.yaml first" >&2
    exit 1
fi
ca="$(kubectl -n "$NAMESPACE" get secret "$secret" -o jsonpath='{.data.ca\.crt}')"
token="$(printf '%s' "$token" | base64 --decode)"

# base64 without line breaks, on Linux and macOS
cat <<KUBECONFIG | base64 | tr -d '\n'
apiVersion: v1
kind: Config
clusters:
  - name: deploy
    cluster:
      server: ${SERVER}
      certificate-authority-data: ${ca}
users:
  - name: ${ACCOUNT}
    user:
      token: ${token}
contexts:
  - name: deploy
    context:
      cluster: deploy
      user: ${ACCOUNT}
      namespace: ${NAMESPACE}
current-context: deploy
KUBECONFIG
echo
