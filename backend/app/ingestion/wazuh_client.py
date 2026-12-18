import httpx

from app.core.config import Settings
from app.ingestion.schemas import WazuhStatusSummary


class WazuhApiClient:
    """
    Client for the documented Wazuh Manager REST API (/security/user/authenticate).
    Does not fabricate telemetry when Wazuh credentials or host are absent.
    """

    def __init__(self, settings: Settings) -> None:
        self._settings = settings

    def check_status(self) -> WazuhStatusSummary:
        if not self._settings.is_wazuh_configured:
            return WazuhStatusSummary(
                configured=False,
                api_url=None,
                reachable=False,
                message=(
                    "Wazuh Manager API is not configured. Set WAZUH_API_URL, "
                    "WAZUH_API_USER, and WAZUH_API_PASSWORD or push verified alerts "
                    "to POST /api/v1/ingestion/wazuh/events."
                ),
            )

        base_url = self._settings.wazuh_api_url.rstrip("/")
        try:
            with httpx.Client(
                verify=self._settings.wazuh_verify_ssl,
                timeout=self._settings.wazuh_request_timeout_seconds,
            ) as client:
                response = client.post(
                    f"{base_url}/security/user/authenticate",
                    auth=(self._settings.wazuh_api_user, self._settings.wazuh_api_password),
                )
                if response.status_code == 200:
                    try:
                        body = response.json()
                        token = body.get("data", {}).get("token")
                    except ValueError:
                        token = None
                    if token:
                        return WazuhStatusSummary(
                            configured=True,
                            api_url=base_url,
                            reachable=True,
                            message="Connected and authenticated with Wazuh Manager API.",
                        )
                    return WazuhStatusSummary(
                        configured=True,
                        api_url=base_url,
                        reachable=False,
                        message="Wazuh endpoint returned 200 without an auth token payload.",
                    )
                return WazuhStatusSummary(
                    configured=True,
                    api_url=base_url,
                    reachable=False,
                    message=f"Wazuh Manager API returned HTTP {response.status_code}.",
                )
        except httpx.HTTPError as exc:
            return WazuhStatusSummary(
                configured=True,
                api_url=base_url,
                reachable=False,
                message=f"Unable to reach Wazuh Manager API: {exc}",
            )
