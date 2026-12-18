from __future__ import annotations

import uuid
from datetime import datetime
from geoalchemy2 import Geometry
from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, String, Text, func
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class Building(Base):
    __tablename__ = "buildings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    osm_id: Mapped[str | None] = mapped_column(String(64))
    name: Mapped[str | None] = mapped_column(Text, default="")
    building_type: Mapped[str | None] = mapped_column(String(64), default="yes")
    geom: Mapped[object] = mapped_column(Geometry("MULTIPOLYGON", srid=4326), nullable=False)
    source: Mapped[str] = mapped_column(Text, nullable=False)


class Road(Base):
    __tablename__ = "roads"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    osm_id: Mapped[str | None] = mapped_column(String(64))
    name: Mapped[str | None] = mapped_column(Text, default="")
    highway_type: Mapped[str | None] = mapped_column(String(64), default="unclassified")
    geom: Mapped[object] = mapped_column(Geometry("MULTILINESTRING", srid=4326), nullable=False)
    source: Mapped[str] = mapped_column(Text, nullable=False)


class GreenSpace(Base):
    __tablename__ = "green_spaces"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    osm_id: Mapped[str | None] = mapped_column(String(64))
    name: Mapped[str | None] = mapped_column(Text, default="")
    landcover: Mapped[str | None] = mapped_column(String(64), default="green")
    geom: Mapped[object] = mapped_column(Geometry("MULTIPOLYGON", srid=4326), nullable=False)
    source: Mapped[str] = mapped_column(Text, nullable=False)


class Waterbody(Base):
    __tablename__ = "waterbodies"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    osm_id: Mapped[str | None] = mapped_column(String(64))
    name: Mapped[str | None] = mapped_column(Text, default="")
    water_type: Mapped[str | None] = mapped_column(String(64), default="water")
    geom: Mapped[object] = mapped_column(Geometry("MULTIPOLYGON", srid=4326), nullable=False)
    source: Mapped[str] = mapped_column(Text, nullable=False)


class ExistingStation(Base):
    __tablename__ = "existing_stations"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    osm_id: Mapped[str | None] = mapped_column(String(64))
    name: Mapped[str] = mapped_column(Text, nullable=False)
    transport_type: Mapped[str | None] = mapped_column(String(64), default="bus_stop")
    geom: Mapped[object] = mapped_column(Geometry("POINT", srid=4326), nullable=False)
    source: Mapped[str] = mapped_column(Text, nullable=False)


class PopulationGrid(Base):
    __tablename__ = "population_grids"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    cell_id: Mapped[str | None] = mapped_column(String(64))
    population: Mapped[float] = mapped_column(Float, nullable=False)
    geom: Mapped[object] = mapped_column(Geometry("MULTIPOLYGON", srid=4326), nullable=False)
    source: Mapped[str] = mapped_column(Text, nullable=False)


class HazardZone(Base):
    __tablename__ = "hazard_zones"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    hazard_type: Mapped[str] = mapped_column(String(128), nullable=False)
    severity: Mapped[str | None] = mapped_column(String(64))
    geom: Mapped[object] = mapped_column(Geometry("MULTIPOLYGON", srid=4326), nullable=False)
    source: Mapped[str] = mapped_column(Text, nullable=False)


class Proposal(Base):
    __tablename__ = "proposals"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    proposal_type: Mapped[str] = mapped_column(String(64), nullable=False)
    geom: Mapped[object] = mapped_column(Geometry("GEOMETRY", srid=4326), nullable=False)
    station_locations: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    dataset_version: Mapped[str] = mapped_column(String(128), nullable=False)
    analysis_assumptions: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)

    stations: Mapped[list["ProposedStation"]] = relationship(
        back_populates="proposal", cascade="all, delete-orphan"
    )
    simulation_results: Mapped[list["SimulationResult"]] = relationship(
        back_populates="proposal", cascade="all, delete-orphan"
    )


class ProposedStation(Base):
    __tablename__ = "stations"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    proposal_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("proposals.id", ondelete="CASCADE"), nullable=False
    )
    name: Mapped[str | None] = mapped_column(String(255), default="Proposed Station")
    geom: Mapped[object] = mapped_column(Geometry("POINT", srid=4326), nullable=False)

    proposal: Mapped["Proposal"] = relationship(back_populates="stations")


class SimulationResult(Base):
    __tablename__ = "simulation_results"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    proposal_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("proposals.id", ondelete="CASCADE"), nullable=False
    )
    metrics: Mapped[dict] = mapped_column(JSONB, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    dataset_version: Mapped[str] = mapped_column(String(128), nullable=False)
    analysis_metadata: Mapped[dict] = mapped_column(JSONB, nullable=False)

    proposal: Mapped["Proposal"] = relationship(back_populates="simulation_results")


class DatasetCatalog(Base):
    __tablename__ = "dataset_catalog"

    layer_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    source_provider: Mapped[str] = mapped_column(Text, nullable=False)
    dataset_version: Mapped[str] = mapped_column(String(128), nullable=False)
    crs: Mapped[str] = mapped_column(String(32), nullable=False, default="EPSG:4326")
    feature_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    is_available: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    imported_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    notes: Mapped[str | None] = mapped_column(Text, default="")
