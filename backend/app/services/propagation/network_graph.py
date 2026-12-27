from __future__ import annotations

from collections import defaultdict
from typing import Any, Dict, List, Set

import networkx as nx
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.database.models import LiveTrainSchedule, PropagationObservation


class RailwayNetworkGraphService:
    """
    Builds a REAL verified NetworkX DiGraph strictly from stored RailCore schedules
    and live train observations. ZERO invented routes or station connections.
    """

    def build_graph(self, db: Session) -> nx.DiGraph:
        G = nx.DiGraph()

        # Latest schedule per train (stopping stations = verified scheduled route!)
        sched_rows = list(
            db.execute(select(LiveTrainSchedule).order_by(desc(LiveTrainSchedule.retrieved_at), desc(LiveTrainSchedule.id)))
            .scalars()
            .all()
        )
        seen_trains: Set[str] = set()
        for r in sched_rows:
            if r.train_number in seen_trains:
                continue
            seen_trains.add(r.train_number)
            stops = (r.stops_json or {}).get("stops") if isinstance(r.stops_json, dict) else []
            ordered = sorted(
                [s for s in stops if isinstance(s, dict) and s.get("station_code")],
                key=lambda s: int(s.get("stop_sequence", 0)),
            )
            for idx, st in enumerate(ordered):
                code = str(st["station_code"]).upper()
                if code not in G:
                    G.add_node(code, station_name=st.get("station_name") or code, trains=set())
                G.nodes[code]["trains"].add(r.train_number)
                if idx + 1 < len(ordered):
                    nxt = str(ordered[idx + 1]["station_code"]).upper()
                    if nxt not in G:
                        G.add_node(nxt, station_name=ordered[idx + 1].get("station_name") or nxt, trains=set())
                    G.nodes[nxt]["trains"].add(r.train_number)
                    if G.has_edge(code, nxt):
                        G.edges[code, nxt]["trains"].add(r.train_number)
                    else:
                        d1 = st.get("distance_km")
                        d2 = ordered[idx + 1].get("distance_km")
                        seg_km = round(float(d2) - float(d1), 1) if d1 is not None and d2 is not None and float(d2) >= float(d1) else None
                        G.add_edge(code, nxt, trains={r.train_number}, distance_km=seg_km, source="railcore_schedule")

        # Attach observed delay summaries strictly where real observations exist
        obs_rows = list(
            db.execute(
                select(PropagationObservation).where(
                    PropagationObservation.is_observed.is_(True),
                    PropagationObservation.is_stopping.is_(True),
                )
            )
            .scalars()
            .all()
        )
        delays_by_code: Dict[str, List[float]] = defaultdict(list)
        for o in obs_rows:
            if o.delay_minutes is not None:
                delays_by_code[o.station_code].append(float(o.delay_minutes))

        for code in G.nodes:
            ds = delays_by_code.get(code, [])
            G.nodes[code]["avg_observed_delay"] = round(sum(ds) / len(ds), 2) if ds else None
            G.nodes[code]["observed_stop_count"] = len(ds)

        return G

    def summarize(self, db: Session) -> Dict[str, Any]:
        G = self.build_graph(db)
        if G.number_of_nodes() == 0:
            return {
                "available": False,
                "node_count": 0,
                "edge_count": 0,
                "connected_components": 0,
                "shared_hubs": [],
                "nodes": [],
                "edges": [],
                "note": "No verified RailCore schedule routes are stored in the database yet.",
            }

        comps = nx.number_weakly_connected_components(G)
        deg_cent = nx.degree_centrality(G) if G.number_of_nodes() > 1 else {n: 0.0 for n in G.nodes}

        nodes = []
        shared_hubs = []
        for n, data in G.nodes(data=True):
            trains = sorted(data.get("trains", set()))
            item = {
                "station_code": n,
                "station_name": data.get("station_name", n),
                "train_count": len(trains),
                "trains": trains,
                "in_degree": G.in_degree(n),
                "out_degree": G.out_degree(n),
                "degree_centrality": round(deg_cent.get(n, 0.0), 4),
                "avg_observed_delay": data.get("avg_observed_delay"),
                "observed_stop_count": data.get("observed_stop_count", 0),
                "downstream_reachable_count": len(nx.descendants(G, n)),
            }
            nodes.append(item)
            if len(trains) >= 2:
                shared_hubs.append(item)

        nodes.sort(key=lambda x: (x["train_count"], x["degree_centrality"]), reverse=True)
        shared_hubs.sort(key=lambda x: (x["train_count"], x["downstream_reachable_count"]), reverse=True)

        edges = []
        for u, v, edata in G.edges(data=True):
            edges.append(
                {
                    "from": u,
                    "to": v,
                    "trains": sorted(edata.get("trains", set())),
                    "distance_km": edata.get("distance_km"),
                    "source": edata.get("source", "railcore_schedule"),
                }
            )

        return {
            "available": True,
            "graph_library": f"networkx {nx.__version__}",
            "scope": "verified_scheduled_stopping_routes_only",
            "node_count": G.number_of_nodes(),
            "edge_count": G.number_of_edges(),
            "connected_components": comps,
            "shared_hub_count": len(shared_hubs),
            "shared_hubs": shared_hubs[:15],
            "nodes": nodes,
            "edges": edges,
            "disclaimer": (
                "Graph reflects verified scheduled train stop connections from RailCore schedules only. "
                "Network connectivity indicates possible route overlap, NOT verified operational rake-sharing causation."
            ),
        }
