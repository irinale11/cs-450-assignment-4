import React, { Component } from "react";
import * as d3 from "d3";

class InteractiveStreamGraph extends Component {
    componentDidUpdate(){
    const chartData = this.props.csvData;
    console.log("Rendering chart with data:", chartData);
    // Don't render if data is empty
    if (!chartData || chartData.length === 0) {
        return;
    }
    
    // Define the LLM model names to visualize
    const llmModels = ["GPT-4", "Gemini", "PaLM-2", "Claude", "LLaMA-3.1"];

    // Write the D3.js code to create the interactive streamgraph visualization here
    const colors = {
      "GPT-4": "#e41a1c",
      "Gemini": "#377eb8",
      "PaLM-2": "#4daf4a",
      "Claude": "#984ea3",
      "LLaMA-3.1": "#ff7f00",
    };

    const margin = { top: 110, right: 180, bottom: 40, left: 50 }; 
    const width = 600, height = 500;
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;
    
    const svg = d3.select("svg.svg_parent")
      .style("display", "block") 
      .style("margin-top", "0px")
      .style("margin-left", "0px")
      .style("margin-right", "auto");
    
    svg.selectAll("*").remove();
    
    const g = svg
      .attr("width", width)
      .attr("height", height)
      .append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);
    
    const x = d3.scaleTime()
      .domain(d3.extent(chartData, d => d.Date))
      .range([0, innerW]);
    
    const stack = d3.stack()
      .keys(llmModels)
      .order(d3.stackOrderNone)
      .offset(d3.stackOffsetWiggle);
    
    const series = stack(chartData);
    
    const yMin = d3.min(series, s => d3.min(s, d => d[0])); 
    const yMax = d3.max(series, s => d3.max(s, d => d[1]));
    const y = d3.scaleLinear()
      .domain([yMin, yMax])
      .nice()
      .range([innerH, 0]);
    
    const area = d3.area()
      .x((d, i) => x(chartData[i].Date))
      .y0(d => y(d[0]))
      .y1(d => y(d[1]))
      .curve(d3.curveBasis);
    
    g.append("g")
      .attr("transform", `translate(0,${innerH})`)
      .call(d3.axisBottom(x).ticks(d3.timeMonth.every(1)).tickFormat(d3.timeFormat("%b")));
    
    let tip = d3.select("#tooltip");
    if (tip.empty()) {
      tip = d3.select("body").append("div")
        .attr("id", "tooltip")
        .style("position", "absolute")
        .style("pointer-events", "none")
        .style("background", "white")
        .style("border", "1px solid #ccc")
        .style("border-radius", "8px")
        .style("padding", "8px")
        .style("box-shadow", "0 2px 8px rgba(0,0,0,0.15)")
        .style("opacity", 0);
    }
    
    const drawMini = (modelKey) => {
      tip.selectAll("*").remove();
    
      tip.append("div")
        .style("font-weight", "600")
        .style("margin-bottom", "4px")
        .text(modelKey);
    
      const mW = 220, mH = 140;
      const mMar = { top: 20, right: 10, bottom: 30, left: 30 };
      const miniSvg = tip.append("svg").attr("width", mW).attr("height", mH);
      const miniG = miniSvg.append("g").attr("transform", `translate(${mMar.left},${mMar.top})`);
      const miniInnerW = mW - mMar.left - mMar.right;
      const miniInnerH = mH - mMar.top - mMar.bottom;
    
      const modelSeries = chartData.map(d => ({ date: d.Date, value: +d[modelKey] }));
      const xBand = d3.scaleBand()
        .domain(modelSeries.map(d => d3.timeFormat("%b")(d.date)))
        .range([0, miniInnerW]).padding(0.1);
      const yLin = d3.scaleLinear()
        .domain([0, d3.max(modelSeries, d => d.value) || 1]).nice()
        .range([miniInnerH, 0]);
    
      miniG.append("g").attr("transform", `translate(0,${miniInnerH})`).call(d3.axisBottom(xBand));
      miniG.append("g").call(d3.axisLeft(yLin).ticks(4));
    
      miniG.selectAll("rect")
        .data(modelSeries)
        .join("rect")
        .attr("x", d => xBand(d3.timeFormat("%b")(d.date)))
        .attr("y", d => yLin(d.value))
        .attr("width", xBand.bandwidth())
        .attr("height", d => miniInnerH - yLin(d.value))
        .attr("fill", colors[modelKey]);
    };
    
    const showTip = (event, key) => {
      drawMini(key);
      tip.style("opacity", 1)
         .style("left", `${event.pageX + 12}px`)
         .style("top", `${event.pageY + 12}px`);
    };
    const moveTip = (event) => {
      tip.style("left", `${event.pageX + 12}px`).style("top", `${event.pageY + 12}px`);
    };
    const hideTip = () => tip.style("opacity", 0);
    
    // Layers
    g.selectAll(".layer")
      .data(series, d => d.key)
      .join("path")
      .attr("class", "layer")
      .attr("d", area)
      .attr("fill", d => colors[d.key])
      .attr("opacity", 0.95)
      .on("mouseenter", function (event, d) {
        d3.select(this).attr("opacity", 1);
        showTip(event, d.key);
      })
      .on("mousemove", moveTip)
      .on("mouseleave", function () {
        d3.select(this).attr("opacity", 0.95);
        hideTip();
      });
    
    const legend = g.append("g").attr("transform", `translate(${innerW + 20}, 10)`);
    const legendOrderTopFirst = series.map(s => s.key).slice().reverse();
    legend.selectAll("g")
      .data(legendOrderTopFirst)
      .join(enter => {
        const row = enter.append("g").attr("transform", (_d, i) => `translate(0, ${i * 24})`);
        row.append("rect").attr("width", 16).attr("height", 16).attr("rx", 3).attr("fill", d => colors[d]);
        row.append("text").attr("x", 22).attr("y", 12).style("font-size", "12px").text(d => d);
        return row;
      });

    }

  render() {
    return (
      <svg style={{ width: 600, height: 500 }} className="svg_parent">
        
      </svg>
    );
  }
}

export default InteractiveStreamGraph;
