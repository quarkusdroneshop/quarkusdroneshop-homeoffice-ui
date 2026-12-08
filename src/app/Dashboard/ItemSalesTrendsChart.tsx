import React from 'react';

import {
    Card,
    CardBody,
    CardTitle
   } from '@patternfly/react-core';

import { 
  Chart, 
  ChartArea, 
  ChartAxis, 
  ChartStack, 
  ChartLegend, 
  ChartScatter,
  ChartThemeColor, 
  createContainer
} from '@patternfly/react-charts';

import { gql, useQuery } from '@apollo/client';
import { chartColors, axisStyle } from './chartTheme';
import client from 'src/apolloclient'

interface ItemSalesTrendsChartState { data: any[] }
export class ItemSalesTrendsChart extends React.Component<Record<string, never>, ItemSalesTrendsChartState> {
    constructor(props) {
        super(props);

        this.state = {
          data: []
        };

        this.loadGraphqlData = this.loadGraphqlData.bind(this);

        setInterval(this.loadGraphqlData, 3 * 1000);
        this.loadGraphqlData();
        
      }

      loadGraphqlData(){
        const endingDate = new Date();
        const endDateString = endingDate.toISOString().slice(0,10);

        endingDate.setDate(endingDate.getDate() - 6);
        const startDateString = endingDate.toISOString().slice(0,10);


        const GET_PRODUCT_SALES = gql`
        query itemSalesTrendsByDate($startDate: String!, $endDate: String!){
          itemSalesTrendsByDate (startDate: $startDate, endDate: $endDate) {
            item
            productItemSales {
              item
              saleDate
              salesTotal
            }
          }
        }
        `;

        //console.log("Making GraphQL Request")
        client.query({
            query: GET_PRODUCT_SALES ,
            variables: {startDate: startDateString, endDate: endDateString}
          })
          .then(response => {
            const rawData = response.data?.itemSalesTrendsByDate || [];

            const converted = rawData.map(item => ({
              ...item,
              productItemSales: item.productItemSales.map(sale => ({
                ...sale,
                saleDate: new Date(sale.saleDate)
              }))
            }));

            this.setState({ data: converted });
          })
          .catch(err => {
            console.error('Failed to load product sales data:', err);
          });
        }

      render() {
        const data = this.state.data;

        const CursorVoronoiContainer = createContainer("cursor", "voronoi");
        // ChartThemeColor.multiOrdered の系列色 (マーカーを面グラフの色に合わせるため)
        const colorScale = chartColors;
        
        return (
                    <Card isHoverable>
                    <CardTitle>Item Sales Trends</CardTitle>
                        <CardBody>
                            <Chart
                                ariaDesc="Item Sales"
                                ariaTitle="Item Sales Chart"
                                containerComponent={
                                <CursorVoronoiContainer
                                    cursorDimension="x"
                                    labels={({ datum }) => `${datum.item}: ${datum.salesTotal}`}
                                    mouseFollowTooltips
                                    voronoiDimension="x"
                                    voronoiPadding={50}
                                />
                                }
                                legendData={data.map(i => {
                                  return {name: i.item}
                                })}
                                legendPosition="bottom-left"
                                legendAllowWrap={true}
                                legendComponent={
                                  <ChartLegend style={{labels: {fontSize: 10, fill: '#e0e0e0'}}}/>
                                }
                                height={230}
                                padding={{
                                bottom: 75, // Adjusted to accomodate legend
                                left: 50,
                                right: 40,
                                top: 0,
                                }}
                                //maxDomain={{y: 50}}
                                colorScale={chartColors}
                                width={600}
                              >
                                <ChartAxis
                                  style={axisStyle}
                                  tickFormat={(date) =>
                                    new Date(date).toLocaleDateString('ja-JP', {
                                      month: '2-digit',
                                      day: '2-digit',
                                      hour: '2-digit',
                                      minute: '2-digit'
                                    })
                                  }
                                />
                                <ChartAxis dependentAxis showGrid style={axisStyle} />
                                <ChartStack>
                                  {data
                                    .filter(d => d.productItemSales.length > 0)
                                    .map((value, index) => (
                                      <ChartArea
                                        key={`${value.item}-${index}`}
                                        data={value.productItemSales}
                                        x="saleDate"
                                        y="salesTotal"
                                        interpolation="monotoneX"
                                        style={{ data: { fillOpacity: 0.35, strokeWidth: 2, stroke: colorScale[index % colorScale.length], fill: colorScale[index % colorScale.length] } }}
                                        name={value.item}
                                      />
                                    ))}
                                </ChartStack>
                                {/* 1 点しかない系列は面グラフでは線/面が描けず見えないため、点 (マーカー) を重ねて表示する */}
                                {data
                                  .filter(d => d.productItemSales.length > 0)
                                  .map((value, index) => ({ value, index }))
                                  .filter(({ value }) => value.productItemSales.length === 1)
                                  .map(({ value, index }) => (
                                    <ChartScatter
                                      key={`pt-${value.item}-${index}`}
                                      data={value.productItemSales}
                                      x="saleDate"
                                      y="salesTotal"
                                      size={5}
                                      name={`${value.item}-point`}
                                      style={{ data: { fill: colorScale[index % colorScale.length] } }}
                                    />
                                  ))}
                            </Chart>
                        </CardBody>
                    </Card>
        );
      }
    }