import type { ScenarioDefinition } from '../types';

export const SCENARIO_DEFINITIONS: ScenarioDefinition[] = [
  {
    id: 'scenario-1',
    number: 'Scenario 01',
    title: 'Transit Corridor Optimization',
    description:
      'Compare two proposed transit alignments and station arrangements across Central Coimbatore.',
    category: 'Mobility & Transit',
    objective:
      'Evaluate population proximity within 500m of proposed stations against existing transit coverage, building footprint intersections, and urban green-space trade-offs.',
    studyFocus: 'Central Coimbatore Arterial Spine (RS Puram – Gandhipuram – Town Hall)',
    requiredDatasets: [
      'OpenStreetMap Buildings',
      'OpenStreetMap Roads & Existing Transport',
      'WorldPop Population Grid',
      'Green Spaces & Verified Hazard Data (if available)',
    ],
    planA: {
      label: 'Plan A',
      title: 'Central Arterial Spine',
      summary:
        'Follows the dense central commercial corridor between RS Puram and Gandhipuram.',
      focusGeometryType: 'Transit Polyline + 3 Proposed Station Points',
      stationNotes: 'RS Puram East, Cross Cut West, and Gandhipuram Hub (500m proximity buffers).',
    },
    planB: {
      label: 'Plan B',
      title: 'Southern Civic Bypass Alignment',
      summary:
        'Routes south of VOC Park toward Coimbatore Junction and Race Course to test underserved station coverage.',
      focusGeometryType: 'Alternative Transit Polyline + 3 Proposed Station Points',
      stationNotes: 'Town Hall North, Junction Link, and Race Course East (500m proximity buffers).',
    },
    simulationStatus: 'ready',
    planAPayload: {
      name: 'Scenario 1 · Plan A (Central Arterial Spine)',
      proposal_type: 'transit_corridor',
      summary: 'Follows the dense central commercial corridor between RS Puram and Gandhipuram.',
      geometry: {
        type: 'LineString',
        coordinates: [
          [76.9515, 11.0065],
          [76.9575, 11.0102],
          [76.9642, 11.0138],
          [76.9688, 11.0182],
        ],
      },
      station_locations: [
        { name: 'Plan A Station 1 (RS Puram East)', coordinates: [76.9522, 11.0069] },
        { name: 'Plan A Station 2 (Cross Cut West)', coordinates: [76.961, 11.0121] },
        { name: 'Plan A Station 3 (Gandhipuram Hub)', coordinates: [76.9682, 11.0176] },
      ],
    },
    planBPayload: {
      name: 'Scenario 1 · Plan B (Southern Civic Bypass Alignment)',
      proposal_type: 'transit_corridor',
      summary:
        'Routes south of VOC Park toward Coimbatore Junction and Race Course to test underserved station coverage.',
      geometry: {
        type: 'LineString',
        coordinates: [
          [76.9518, 10.9992],
          [76.9598, 10.9985],
          [76.9675, 11.0022],
          [76.9735, 11.0085],
        ],
      },
      station_locations: [
        { name: 'Plan B Station 1 (Town Hall North)', coordinates: [76.953, 10.999] },
        { name: 'Plan B Station 2 (Junction Link)', coordinates: [76.9635, 11.0002] },
        { name: 'Plan B Station 3 (Race Course East)', coordinates: [76.9725, 11.0074] },
      ],
    },
  },
  {
    id: 'scenario-2',
    number: 'Scenario 02',
    title: 'Sustainable Residential Development',
    description:
      'Compare two potential residential development areas and their social and environmental effects.',
    category: 'Urban Growth & Land Use',
    objective:
      'Assess existing building footprint overlap, estimated population exposure, and green-space loss between two candidate residential expansion parcels.',
    studyFocus: 'Central-East Residential Zones (Gandhipuram South vs. Race Course Edge)',
    requiredDatasets: [
      'OpenStreetMap Buildings',
      'OpenStreetMap Green Spaces',
      'WorldPop Population Grid',
      'Verified Hazard Zones (if available)',
    ],
    planA: {
      label: 'Plan A',
      title: 'High-Density Infill Parcel',
      summary:
        'Compact urban infill footprint near existing commercial blocks and arterial roads.',
      focusGeometryType: 'Development Boundary Polygon',
      stationNotes: 'Evaluated primarily for social exposure and green-space overlap.',
    },
    planB: {
      label: 'Plan B',
      title: 'Lower-Conflict Eastern Parcel',
      summary:
        'Eastern parcel designed to test lower building intersection while monitoring green-space sensitivity.',
      focusGeometryType: 'Alternative Development Boundary Polygon',
      stationNotes: 'Compared on net footprint overlap and green-space impact percentage.',
    },
    simulationStatus: 'ready',
    planAPayload: {
      name: 'Scenario 2 · Plan A (High-Density Infill Parcel)',
      proposal_type: 'development_zone',
      summary:
        'Compact urban infill footprint near existing commercial blocks and arterial roads.',
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [76.9585, 11.0068],
            [76.9642, 11.0068],
            [76.9642, 11.0112],
            [76.9585, 11.0112],
            [76.9585, 11.0068],
          ],
        ],
      },
      station_locations: [],
    },
    planBPayload: {
      name: 'Scenario 2 · Plan B (Lower-Conflict Eastern Parcel)',
      proposal_type: 'development_zone',
      summary:
        'Eastern parcel designed to test lower building intersection while monitoring green-space sensitivity.',
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [76.9688, 11.0025],
            [76.9748, 11.0025],
            [76.9748, 11.0072],
            [76.9688, 11.0072],
            [76.9688, 11.0025],
          ],
        ],
      },
      station_locations: [],
    },
  },
  {
    id: 'scenario-3',
    number: 'Scenario 03',
    title: 'Waterbody and Hazard-Sensitive Development',
    description:
      'Compare proposals near waterbodies and drainage features using verified hazard data where available.',
    category: 'Environmental & Hazard Resilience',
    objective:
      'Examine waterbody proximity as an environmental sensitivity indicator, quantify green-space overlap, and check verified flood-susceptibility intersections without conflating proximity with confirmed flood risk.',
    studyFocus: 'Ukkadam Lake & Valaan Kulam Corridor',
    requiredDatasets: [
      'OpenStreetMap Waterbodies & Drainage',
      'OpenStreetMap Green Spaces',
      'OpenStreetMap Buildings',
      'Verified Flood-Susceptibility Dataset (required for hazard metrics)',
    ],
    planA: {
      label: 'Plan A',
      title: 'Lake-Adjacent Footprint',
      summary:
        'Footprint positioned directly north of Valaan Kulam / Ukkadam Lake to evaluate riparian buffer sensitivity.',
      focusGeometryType: 'Development Boundary Polygon',
      stationNotes: 'Waterbody proximity reported separately from verified hazard zones.',
    },
    planB: {
      label: 'Plan B',
      title: 'Setback-Adjusted Footprint',
      summary:
        'Setback-adjusted footprint shifted north away from lake boundaries to test reduced environmental sensitivity.',
      focusGeometryType: 'Alternative Development Boundary Polygon',
      stationNotes: 'Evaluates trade-off between usable parcel area and ecological sensitivity.',
    },
    simulationStatus: 'ready',
    planAPayload: {
      name: 'Scenario 3 · Plan A (Lake-Adjacent Footprint)',
      proposal_type: 'development_zone',
      summary:
        'Footprint positioned directly north of Valaan Kulam / Ukkadam Lake to evaluate riparian buffer sensitivity.',
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [76.961, 10.9912],
            [76.9665, 10.9912],
            [76.9665, 10.9952],
            [76.961, 10.9952],
            [76.961, 10.9912],
          ],
        ],
      },
      station_locations: [],
    },
    planBPayload: {
      name: 'Scenario 3 · Plan B (Setback-Adjusted Footprint)',
      proposal_type: 'development_zone',
      summary:
        'Setback-adjusted footprint shifted north away from lake boundaries to test reduced environmental sensitivity.',
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [76.9605, 10.9968],
            [76.966, 10.9968],
            [76.966, 11.0005],
            [76.9605, 11.0005],
            [76.9605, 10.9968],
          ],
        ],
      },
      station_locations: [],
    },
  },
];
