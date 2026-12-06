// js/epiPdfGeneral.js
// Generación local del PDF del formato epidemiológico general (Anverso, Reverso, EPI-1 Individual)

import {
  PDFDocument, StandardFonts
} from 'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/+esm';
import {
  obtenerBytesPlantilla,
  prepararContextoEpiGeneral
} from './epiUtils.js';

const BOXES = {"p0":{"V4":[306.46,781.84,245.23,9.18],"N6":[202.82,763.49,92.07,9.18],"AC6":[389.41,763.49,23.53,9.18],"AF6":[431.82,763.49,38.72,9.18],"AJ6":[499.71,763.49,51.98,9.18],"L8":[178.11,745.14,66.95,9.18],"Q8":[245.06,745.14,109.65,9.18],"Z8":[354.71,745.14,185.41,9.18],"E11":[95.57,717.61,107.25,9.18],"N11":[202.82,717.61,80.51,9.18],"T11":[283.33,717.61,71.38,9.18],"Z11":[354.71,717.61,58.23,9.18],"AL11":[528.56,717.61,11.57,9.18],"AM11":[540.12,717.61,11.57,9.18],"D14":[84.01,690.09,21.94,9.18],"G14":[116.71,690.09,27.5,9.18],"J14":[152.99,690.09,25.11,9.18],"Q14":[245.06,690.09,49.84,9.18],"X14":[331.58,690.09,34.7,9.18],"AF14":[431.82,690.09,119.87,9.18],"F16":[105.94,671.74,225.63,9.18],"AD16":[400.97,671.74,150.71,9.18],"I18":[144.22,653.38,127.55,9.18],"S18":[271.76,653.38,117.64,9.18],"AC18":[389.41,653.38,162.28,9.18],"I20":[144.22,635.49,407.47,9.18],"M22":[190.07,617.14,361.62,9.18],"S24":[271.76,598.79,23.13,9.18],"V24":[306.46,598.79,25.11,9.18],"Y24":[343.14,598.79,23.13,9.18],"AB24":[377.84,598.79,23.13,9.18],"S26":[271.76,580.43,23.13,9.18],"V26":[306.46,580.43,25.11,9.18],"Y26":[343.14,580.43,23.13,9.18],"AB26":[377.84,580.43,23.13,9.18],"AG26":[456.59,580.43,23.44,9.18],"L27":[178.11,571.26,52.61,9.18],"M29":[190.07,552.91,12.75,9.18],"M30":[190.07,543.73,12.75,9.18],"M31":[190.07,534.56,12.75,9.18],"M32":[190.07,525.38,12.75,9.18],"M33":[190.07,516.2,12.75,9.18],"M34":[190.07,507.03,12.75,9.18],"M35":[190.07,497.85,12.75,9.18],"M36":[190.07,488.68,12.75,9.18],"V29":[306.46,552.91,13.55,9.18],"V30":[306.46,543.73,13.55,9.18],"V31":[306.46,534.56,13.55,9.18],"V32":[306.46,525.38,13.55,9.18],"V33":[306.46,516.2,13.55,9.18],"V34":[306.46,507.03,13.55,9.18],"V35":[306.46,497.85,13.55,9.18],"V36":[306.46,488.68,13.55,9.18],"AE29":[412.94,552.91,18.88,9.18],"AE30":[412.94,543.73,18.88,9.18],"AE31":[412.94,534.56,18.88,9.18],"AE32":[412.94,525.38,18.88,9.18],"AE33":[412.94,516.2,18.88,9.18],"AE34":[412.94,507.03,18.88,9.18],"AE35":[412.94,497.85,18.88,9.18],"AE36":[412.94,488.68,18.88,9.18],"AM29":[540.12,552.91,11.57,9.18],"AM30":[540.12,543.73,11.57,9.18],"AM31":[540.12,534.56,11.57,9.18],"AM32":[540.12,525.38,11.57,9.18],"AM33":[540.12,516.2,11.57,9.18],"AM34":[540.12,507.03,11.57,9.18],"AM35":[540.12,497.85,11.57,9.18],"AM36":[540.12,488.68,11.57,9.18],"H37":[134.64,479.5,254.77,9.18],"C40":[66.08,451.97,485.61,9.18],"C41":[66.08,445.56,485.61,6.42],"C42":[66.08,439.14,485.61,6.42],"C43":[66.08,432.71,485.61,6.42],"C44":[66.08,426.29,485.61,6.42],"C45":[66.08,419.87,485.61,6.42],"C46":[66.08,413.45,485.61,6.42],"C47":[66.08,407.03,485.61,6.42],"C48":[66.08,400.6,485.61,6.42],"C49":[66.08,394.18,485.61,6.42],"I51":[144.22,375.82,8.78,9.18],"K51":[166.14,375.82,11.96,9.18],"P51":[230.71,375.82,201.11,9.18],"AJ51":[499.71,375.82,51.98,9.18],"L53":[178.11,357.47,11.96,9.18],"L54":[178.11,348.3,11.96,9.18],"L55":[178.11,339.12,11.96,9.18],"Y53":[343.14,357.47,11.57,9.18],"AH53":[470.54,357.47,9.49,9.18],"Y54":[343.14,348.3,11.57,9.18],"AH54":[470.54,348.3,9.49,9.18],"AC55":[389.41,339.12,11.57,9.18],"G57":[116.71,320.77,17.93,9.18],"J57":[152.99,320.77,13.15,9.18],"S57":[271.76,320.77,23.13,9.18],"Z57":[354.71,320.77,196.98,9.18],"G60":[116.71,293.7,17.93,9.18],"I60":[144.22,293.7,8.78,9.18],"Q60":[245.06,293.7,26.71,9.18],"T60":[283.33,293.7,23.13,9.18],"W60":[320.01,293.7,23.13,9.18],"AB60":[377.84,293.7,53.98,9.18],"AH60":[470.54,293.7,81.15,9.18],"H63":[134.64,266.63,110.41,9.18],"X63":[331.58,266.63,11.57,9.18],"Z63":[354.71,266.63,11.57,9.18],"AG63":[456.59,266.63,13.95,9.18],"AI63":[480.03,266.63,19.68,9.18],"J65":[152.99,248.28,13.15,9.18],"N65":[202.82,248.28,14.74,9.18],"AF65":[431.82,248.28,38.72,9.18],"AI65":[480.03,248.28,36.96,9.18],"AL65":[528.56,248.28,23.13,9.18],"J67":[152.99,229.93,13.15,9.18],"M67":[190.07,229.93,12.75,9.18],"Q67":[245.06,229.93,15.14,9.18],"D69":[84.01,211.57,11.57,9.18],"F69":[105.94,211.57,10.77,9.18],"I69":[144.22,211.57,8.78,9.18],"L69":[178.11,211.57,11.96,9.18],"O69":[217.56,211.57,13.15,9.18],"T69":[283.33,211.57,11.57,9.18],"AG69":[456.59,211.57,13.95,9.18],"AJ69":[499.71,211.57,17.29,9.18],"D71":[84.01,193.22,11.57,9.18],"F71":[105.94,193.22,10.77,9.18],"I71":[144.22,193.22,8.78,9.18],"L71":[178.11,193.22,11.96,9.18],"O71":[217.56,193.22,13.15,9.18],"T71":[283.33,193.22,11.57,9.18],"AG71":[456.59,193.22,13.95,9.18],"AK71":[516.99,193.22,34.7,9.18],"J73":[152.99,174.87,25.11,9.18],"M73":[190.07,174.87,27.49,9.18],"P73":[230.71,174.87,29.48,9.18],"AG73":[456.59,174.87,23.44,9.18],"P76":[230.71,147.8,14.34,9.18],"AB76":[377.84,147.8,11.57,9.18],"AH76":[470.54,147.8,9.49,9.18],"K78":[166.14,129.45,11.96,9.18],"R78":[260.2,129.45,11.57,9.18],"X78":[331.58,129.45,11.57,9.18],"AC78":[389.41,129.45,11.57,9.18],"AH78":[470.54,129.45,9.49,9.18],"K80":[166.14,107.89,11.96,13.3],"R80":[260.2,107.89,11.57,13.3],"V80":[306.46,107.89,13.55,13.3],"AC80":[389.41,107.89,11.57,13.3],"AG80":[456.59,107.89,95.1,13.3],"L82":[178.11,89.54,11.96,9.18],"R82":[260.2,89.54,11.57,9.18],"D84":[84.01,71.18,82.14,9.18],"K84":[166.14,71.18,128.75,9.18],"U84":[294.9,71.18,256.79,9.18],"H87":[134.64,44.11,18.35,9.18],"K87":[166.14,44.11,23.93,9.18],"N87":[202.82,44.11,27.89,9.18],"S87":[271.76,44.11,23.13,9.18]},"p1":{"E90":[78.85,801.65,11.23,9.94],"K90":[155.24,801.65,12.95,9.94],"O90":[210.91,801.65,14.24,9.94],"U90":[294.62,801.65,12.52,9.94],"Z90":[359.35,801.65,213.21,9.94],"L92":[168.19,781.78,12.95,9.94],"T92":[282.1,781.78,12.52,9.94],"Z92":[359.35,781.78,12.52,9.94],"AF92":[442.8,781.78,26.81,9.94],"AK92":[535.01,781.78,12.52,9.94],"L93":[168.19,771.84,12.95,9.94],"R93":[257.07,771.84,315.49,9.94],"K95":[155.24,751.96,12.95,9.94],"M95":[181.14,751.96,13.8,9.94],"S95":[269.58,751.96,12.52,9.94],"U95":[294.62,751.96,12.52,9.94],"AA95":[371.87,751.96,37.55,9.94],"AK95":[535.01,751.96,12.52,9.94],"AM95":[560.05,751.96,12.52,9.94],"J97":[141.01,732.09,14.24,9.94],"L97":[168.19,732.09,12.95,9.94],"O97":[210.91,732.09,110.89,9.94],"AB97":[384.38,732.09,25.03,9.94],"AE97":[422.36,732.09,47.25,9.94],"AH97":[484.72,732.09,62.81,9.94],"AB98":[384.38,722.15,25.03,9.94],"AE98":[422.36,722.15,47.25,9.94],"AH98":[484.72,722.15,62.81,9.94],"K100":[155.24,699.3,12.95,9.94],"M100":[181.14,699.3,13.8,9.94],"Q100":[240.67,699.3,16.39,9.94],"T100":[282.1,699.3,12.52,9.94],"Y100":[346.83,699.3,12.52,9.94],"AE100":[422.36,699.3,20.44,9.94],"AI100":[494.99,699.3,21.3,9.94],"AL100":[547.53,699.3,12.52,9.94],"AA101":[371.87,689.36,200.7,9.94],"K103":[155.24,669.49,12.95,9.94],"P103":[225.15,669.49,15.53,9.94],"U103":[294.62,669.49,12.52,9.94],"Z103":[359.35,669.49,12.52,9.94],"AE103":[422.36,669.49,20.44,9.94],"AJ103":[516.3,669.49,18.71,9.94],"K105":[155.24,649.61,12.95,9.94],"N105":[194.95,649.61,15.96,9.94],"S105":[269.58,649.61,173.21,9.94],"O107":[210.91,629.74,14.24,9.94],"S107":[269.58,629.74,12.52,9.94],"W107":[321.8,629.74,12.52,9.94],"AC107":[396.9,629.74,12.52,9.94],"AI107":[494.99,629.74,21.3,9.94],"L109":[168.19,609.86,12.95,9.94],"S109":[269.58,609.86,12.52,9.94],"Z109":[359.35,609.86,12.52,9.94],"AG109":[469.61,609.86,15.11,9.94],"N111":[194.95,589.99,15.96,9.94],"W111":[321.8,589.99,12.52,9.94],"AE111":[422.36,589.99,20.44,9.94],"AH111":[484.72,589.99,10.28,9.94],"L113":[168.19,570.11,12.95,9.94],"V113":[307.13,570.11,14.67,9.94],"AA113":[371.87,570.11,12.52,9.94],"AE113":[422.36,570.11,20.44,9.94],"AM113":[560.05,570.11,12.52,9.94],"V115":[307.13,550.24,14.67,9.94],"AA115":[371.87,550.24,12.52,9.94],"C117":[46.93,533.35,525.63,6.95],"C118":[46.93,526.4,525.63,6.95],"C119":[46.93,519.45,525.63,6.95],"C120":[46.93,512.5,525.63,6.95],"C121":[46.93,505.55,525.63,6.95],"C122":[46.93,498.61,525.63,6.95],"L139":[168.19,341.62,12.95,9.94],"N139":[194.95,341.62,15.96,9.94],"R139":[257.07,341.62,25.03,9.94],"U139":[294.62,341.62,27.19,9.94],"X139":[334.32,341.62,25.03,9.94],"AH139":[484.72,341.62,10.28,9.94],"AJ139":[516.3,341.62,18.71,9.94],"I141":[131.5,321.74,93.64,9.94],"S141":[269.58,321.74,89.77,9.94],"AE141":[422.36,321.74,150.2,9.94],"G143":[101.74,304.86,109.17,6.95],"W143":[321.8,304.86,12.52,6.95],"Y143":[346.83,304.86,12.52,6.95],"AC143":[396.9,304.86,12.52,6.95],"AF143":[442.8,304.86,26.81,6.95],"R145":[257.07,284.98,12.52,9.94],"W145":[321.8,284.98,12.52,9.94],"Z145":[359.35,284.98,12.52,9.94],"AJ145":[516.3,284.98,18.71,9.94],"E147":[78.85,265.11,11.23,9.94],"I147":[131.5,265.11,9.5,9.94],"L147":[168.19,265.11,12.95,9.94],"O147":[210.91,265.11,14.24,9.94],"U147":[294.62,265.11,12.52,9.94],"Y147":[346.83,265.11,12.52,9.94],"AC147":[396.9,265.11,12.52,9.94],"AK147":[535.01,265.11,12.52,9.94],"AE149":[422.36,245.23,20.44,9.94],"AE150":[422.36,235.3,20.44,9.94],"AE151":[422.36,225.36,20.44,9.94],"G151":[101.74,225.36,19.41,9.94],"O151":[210.91,225.36,14.24,9.94],"C126":[46.93,459.85,94.08,8.94],"J126":[141.01,459.85,27.19,8.94],"L126":[168.19,459.85,12.95,8.94],"M126":[181.14,459.85,13.8,8.94],"N126":[194.95,459.85,74.64,8.94],"S126":[269.58,459.85,89.77,8.94],"Z126":[359.35,459.85,37.55,8.94],"AC126":[396.9,459.85,12.52,8.94],"AD126":[409.41,459.85,12.95,8.94],"AE126":[422.36,459.85,47.25,8.94],"C127":[46.93,450.91,94.08,8.94],"J127":[141.01,450.91,27.19,8.94],"L127":[168.19,450.91,12.95,8.94],"M127":[181.14,450.91,13.8,8.94],"N127":[194.95,450.91,74.64,8.94],"S127":[269.58,450.91,89.77,8.94],"Z127":[359.35,450.91,37.55,8.94],"AC127":[396.9,450.91,12.52,8.94],"AD127":[409.41,450.91,12.95,8.94],"AE127":[422.36,450.91,47.25,8.94],"C128":[46.93,441.97,94.08,8.94],"J128":[141.01,441.97,27.19,8.94],"L128":[168.19,441.97,12.95,8.94],"M128":[181.14,441.97,13.8,8.94],"N128":[194.95,441.97,74.64,8.94],"S128":[269.58,441.97,89.77,8.94],"Z128":[359.35,441.97,37.55,8.94],"AC128":[396.9,441.97,12.52,8.94],"AD128":[409.41,441.97,12.95,8.94],"AE128":[422.36,441.97,47.25,8.94],"C129":[46.93,433.03,94.08,8.94],"J129":[141.01,433.03,27.19,8.94],"L129":[168.19,433.03,12.95,8.94],"M129":[181.14,433.03,13.8,8.94],"N129":[194.95,433.03,74.64,8.94],"S129":[269.58,433.03,89.77,8.94],"Z129":[359.35,433.03,37.55,8.94],"AC129":[396.9,433.03,12.52,8.94],"AD129":[409.41,433.03,12.95,8.94],"AE129":[422.36,433.03,47.25,8.94],"C130":[46.93,424.09,94.08,8.94],"J130":[141.01,424.09,27.19,8.94],"L130":[168.19,424.09,12.95,8.94],"M130":[181.14,424.09,13.8,8.94],"N130":[194.95,424.09,74.64,8.94],"S130":[269.58,424.09,89.77,8.94],"Z130":[359.35,424.09,37.55,8.94],"AC130":[396.9,424.09,12.52,8.94],"AD130":[409.41,424.09,12.95,8.94],"AE130":[422.36,424.09,47.25,8.94],"C131":[46.93,415.15,94.08,8.94],"J131":[141.01,415.15,27.19,8.94],"L131":[168.19,415.15,12.95,8.94],"M131":[181.14,415.15,13.8,8.94],"N131":[194.95,415.15,74.64,8.94],"S131":[269.58,415.15,89.77,8.94],"Z131":[359.35,415.15,37.55,8.94],"AC131":[396.9,415.15,12.52,8.94],"AD131":[409.41,415.15,12.95,8.94],"AE131":[422.36,415.15,47.25,8.94],"C132":[46.93,406.21,94.08,8.94],"J132":[141.01,406.21,27.19,8.94],"L132":[168.19,406.21,12.95,8.94],"M132":[181.14,406.21,13.8,8.94],"N132":[194.95,406.21,74.64,8.94],"S132":[269.58,406.21,89.77,8.94],"Z132":[359.35,406.21,37.55,8.94],"AC132":[396.9,406.21,12.52,8.94],"AD132":[409.41,406.21,12.95,8.94],"AE132":[422.36,406.21,47.25,8.94],"C133":[46.93,397.26,94.08,8.94],"J133":[141.01,397.26,27.19,8.94],"L133":[168.19,397.26,12.95,8.94],"M133":[181.14,397.26,13.8,8.94],"N133":[194.95,397.26,74.64,8.94],"S133":[269.58,397.26,89.77,8.94],"Z133":[359.35,397.26,37.55,8.94],"AC133":[396.9,397.26,12.52,8.94],"AD133":[409.41,397.26,12.95,8.94],"AE133":[422.36,397.26,47.25,8.94],"C134":[46.93,388.32,94.08,8.94],"J134":[141.01,388.32,27.19,8.94],"L134":[168.19,388.32,12.95,8.94],"M134":[181.14,388.32,13.8,8.94],"N134":[194.95,388.32,74.64,8.94],"S134":[269.58,388.32,89.77,8.94],"Z134":[359.35,388.32,37.55,8.94],"AC134":[396.9,388.32,12.52,8.94],"AD134":[409.41,388.32,12.95,8.94],"AE134":[422.36,388.32,47.25,8.94],"C135":[46.93,379.38,94.08,8.94],"J135":[141.01,379.38,27.19,8.94],"L135":[168.19,379.38,12.95,8.94],"M135":[181.14,379.38,13.8,8.94],"N135":[194.95,379.38,74.64,8.94],"S135":[269.58,379.38,89.77,8.94],"Z135":[359.35,379.38,37.55,8.94],"AC135":[396.9,379.38,12.52,8.94],"AD135":[409.41,379.38,12.95,8.94],"AE135":[422.36,379.38,47.25,8.94],"C136":[46.93,370.44,94.08,8.94],"J136":[141.01,370.44,27.19,8.94],"L136":[168.19,370.44,12.95,8.94],"M136":[181.14,370.44,13.8,8.94],"N136":[194.95,370.44,74.64,8.94],"S136":[269.58,370.44,89.77,8.94],"Z136":[359.35,370.44,37.55,8.94],"AC136":[396.9,370.44,12.52,8.94],"AD136":[409.41,370.44,12.95,8.94],"AE136":[422.36,370.44,47.25,8.94],"C137":[46.93,361.5,94.08,8.94],"J137":[141.01,361.5,27.19,8.94],"L137":[168.19,361.5,12.95,8.94],"M137":[181.14,361.5,13.8,8.94],"N137":[194.95,361.5,74.64,8.94],"S137":[269.58,361.5,89.77,8.94],"Z137":[359.35,361.5,37.55,8.94],"AC137":[396.9,361.5,12.52,8.94],"AD137":[409.41,361.5,12.95,8.94],"AE137":[422.36,361.5,47.25,8.94],"AG126":[469.61,459.85,102.95,8.94],"AG127":[469.61,450.91,102.95,8.94],"AG128":[469.61,441.97,102.95,8.94],"AG129":[469.61,433.03,102.95,8.94],"AG130":[469.61,424.09,102.95,8.94],"AG131":[469.61,415.15,102.95,8.94],"AG132":[469.61,406.21,102.95,8.94],"AG133":[469.61,397.26,102.95,8.94],"AG134":[469.61,388.32,102.95,8.94],"AG135":[469.61,379.38,102.95,8.94],"AG136":[469.61,370.44,102.95,8.94],"AG137":[469.61,361.5,102.95,8.94]},"p2":{"Z2":[462.11,799.7,28.88,16.5],"D6":[142.52,765.91,16.36,8.31],"E6":[158.88,765.91,14.44,8.31],"F6":[173.31,765.91,14.44,8.31],"G6":[187.75,765.91,14.44,8.31],"H6":[202.19,765.91,14.44,8.31],"I6":[216.63,765.91,14.44,8.31],"J6":[231.06,765.91,14.44,8.31],"K6":[245.5,765.91,14.44,8.31],"L6":[259.94,765.91,14.44,8.31],"V6":[404.36,765.91,101.06,8.31],"F8":[173.31,755.39,43.31,9.97],"I8":[216.63,755.39,86.63,9.97],"O8":[303.25,755.39,57.75,9.97],"S8":[361.0,755.39,72.23,9.97],"X8":[433.24,755.39,72.19,9.97],"G11":[187.75,733.24,28.88,11.07],"I11":[216.63,733.24,28.88,11.07],"K11":[245.5,733.24,28.88,11.07],"U11":[389.92,733.24,28.88,11.07],"W11":[418.8,733.24,28.88,11.07],"Y11":[447.67,733.24,28.88,11.07],"G13":[187.75,713.3,129.94,9.97],"S13":[361.0,713.3,144.42,9.97],"D16":[142.52,693.91,45.23,13.85],"G16":[187.75,693.91,43.31,13.85],"J16":[231.06,693.91,43.31,13.85],"M16":[274.38,693.91,43.31,13.85],"S16":[361.0,693.91,14.48,13.85],"T16":[375.49,693.91,14.44,13.85],"U16":[389.92,693.91,14.44,13.85],"V16":[404.36,693.91,14.44,13.85],"W16":[418.8,693.91,14.44,13.85],"X16":[433.24,693.91,14.44,13.85],"Y16":[447.67,693.91,14.44,13.85],"Z16":[462.11,693.91,14.44,13.85],"AA16":[476.55,693.91,14.44,13.85],"AB16":[490.99,693.91,14.44,13.85],"H18":[202.19,673.42,115.5,9.42],"S18":[361.0,673.42,144.42,9.42],"D20":[142.52,656.25,16.36,10.52],"F20":[173.31,656.25,14.44,10.52],"O20":[303.25,656.25,14.44,10.52],"P20":[317.69,656.25,14.44,10.52],"Q20":[332.13,656.25,14.44,10.52],"W20":[418.8,656.25,28.88,10.52],"Y20":[447.67,656.25,28.88,10.52],"AA20":[476.55,656.25,28.88,10.52],"F22":[173.31,633.33,144.38,13.5],"T22":[375.49,633.33,129.94,13.5],"D24":[142.52,613.18,45.23,13.5],"G24":[187.75,613.18,43.31,13.5],"J24":[231.06,613.18,43.31,13.5],"M24":[274.38,613.18,43.31,13.5],"S24":[361.0,613.18,14.48,13.5],"T24":[375.49,613.18,14.44,13.5],"U24":[389.92,613.18,14.44,13.5],"V24":[404.36,613.18,14.44,13.5],"W24":[418.8,613.18,14.44,13.5],"X24":[433.24,613.18,14.44,13.5],"Y24":[447.67,613.18,14.44,13.5],"Z24":[462.11,613.18,14.44,13.5],"AA24":[476.55,613.18,14.44,13.5],"AB24":[490.99,613.18,14.44,13.5],"F27":[173.31,589.82,72.19,9.97],"K27":[245.5,589.82,86.63,9.97],"Q27":[332.13,589.82,57.8,9.97],"U27":[389.92,589.82,115.5,9.97],"E29":[158.88,566.44,202.13,16.25],"V29":[404.36,566.44,101.06,16.25],"G31":[187.75,552.59,57.75,8.86],"K31":[245.5,552.59,86.63,8.86],"Q31":[332.13,552.59,57.8,8.86],"U31":[389.92,552.59,115.5,8.86],"E33":[158.88,529.15,346.55,16.25],"F35":[173.31,515.86,14.44,6.64],"H35":[202.19,515.86,14.44,6.64],"N35":[288.81,515.86,86.67,6.64],"W35":[418.8,515.86,28.88,6.64],"Y35":[447.67,515.86,28.88,6.64],"AA35":[476.55,515.86,28.88,6.64],"G37":[187.75,488.79,28.88,19.57],"I37":[216.63,488.79,28.88,19.57],"K37":[245.5,488.79,28.88,19.57],"Q38":[332.13,488.78,173.3,12.93],"G41":[187.75,468.27,14.44,6.75],"I41":[216.63,468.27,14.44,6.75],"M41":[274.38,468.27,14.44,6.75],"R41":[346.56,468.27,14.44,6.75],"T41":[375.49,468.27,14.44,6.75],"E43":[158.88,454.02,57.75,6.75],"M43":[274.38,454.02,14.44,6.75],"S43":[361.0,454.02,28.92,6.75],"U43":[389.92,454.02,28.88,6.75],"W43":[418.8,454.02,28.88,6.75],"G45":[187.75,440.14,14.44,6.75],"I45":[216.63,440.14,14.44,6.75],"U45":[389.92,440.14,72.19,6.75],"F48":[173.31,418.5,14.44,7.5],"H48":[202.19,418.5,14.44,7.5],"J49":[231.06,411.0,101.06,7.5],"Q49":[332.13,411.0,28.88,7.5],"S49":[361.0,411.0,28.92,7.5],"U49":[389.92,411.0,28.88,7.5],"W49":[418.8,411.0,28.88,7.5],"Y49":[447.67,411.0,28.88,7.5],"AA49":[476.55,411.0,28.88,7.5],"C51":[102.14,396.0,114.49,7.5],"J53":[231.06,378.53,115.5,9.97],"T53":[375.49,378.53,101.06,9.97],"C57":[102.14,345.29,100.05,9.97],"H57":[202.19,345.29,28.88,9.97],"J57":[231.06,345.29,28.88,9.97],"L57":[259.94,345.29,28.88,9.97],"N57":[288.81,345.29,14.44,9.97],"O57":[303.25,345.29,14.44,9.97],"F62":[173.31,298.21,14.44,9.97],"J62":[231.06,298.21,14.44,9.97],"O62":[303.25,298.21,14.44,9.97],"H63":[202.19,288.23,14.44,9.97],"U62":[389.92,298.21,115.5,9.97],"U63":[389.92,288.23,115.5,9.97],"E64":[158.88,278.26,332.11,9.97],"AB66":[490.99,260.53,14.44,9.97],"J69":[231.06,235.61,14.44,9.97],"J70":[231.06,225.63,14.44,9.97],"J71":[231.06,215.66,14.44,9.97],"Z69":[462.11,235.61,14.44,9.97],"Z70":[462.11,225.63,14.44,9.97],"Z71":[462.11,215.66,14.44,9.97],"L72":[259.94,207.9,28.88,7.76],"N72":[288.81,207.9,28.88,7.76],"P72":[317.69,207.9,28.88,7.76],"I74":[216.63,187.96,14.44,9.97],"L74":[259.94,187.96,14.44,9.97],"P74":[317.69,187.96,14.44,9.97],"F76":[173.31,168.01,14.44,9.97],"I76":[216.63,168.01,14.44,9.97],"S76":[361.0,168.01,158.86,9.97],"N77":[288.81,158.04,231.05,9.97],"H78":[202.19,148.07,14.44,9.97],"H79":[202.19,138.09,14.44,9.97],"H80":[202.19,128.12,14.44,9.97],"M79":[274.38,138.09,14.44,9.97],"P79":[317.69,138.09,14.44,9.97],"S79":[361.0,138.09,14.48,9.97],"M81":[274.38,118.15,14.44,9.97],"S81":[361.0,118.15,14.48,9.97],"W81":[418.8,118.15,14.44,9.97],"AA81":[476.55,118.15,14.44,9.97]}};

function sanitizePdfText(val) {
  return String(val ?? '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function truncarAlAncho(font, texto, size, maxWidth) {
  let out = texto;
  while (out.length > 0 && font.widthOfTextAtSize(out, size) > maxWidth) {
    out = out.slice(0, -1);
  }
  return out;
}

function dividirLineasPdf(font, texto, size, maxWidth, maxLines) {
  const words = texto.split(' ').filter(Boolean);
  const lines = [];
  let cur = '';

  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const cand = cur ? `${cur} ${w}` : w;
    if (font.widthOfTextAtSize(cand, size) <= maxWidth) {
      cur = cand;
    } else if (!cur) {
      lines.push(truncarAlAncho(font, w, size, maxWidth));
      if (lines.length >= maxLines) return lines;
    } else {
      lines.push(cur);
      if (lines.length >= maxLines) return lines;
      cur = w;
    }
  }
  if (cur && lines.length < maxLines) {
    lines.push(truncarAlAncho(font, cur, size, maxWidth));
  }
  return lines.slice(0, maxLines);
}

function createPdfStamper(pages, boldFont) {
  const boxMaps = [BOXES.p0, BOXES.p1, BOXES.p2];

  const getBox = (pageIdx, ref) => boxMaps[pageIdx]?.[ref] || null;

  const txt = (pageIdx, ref, val, opts = {}) => {
    const safe = sanitizePdfText(val);
    if (!safe) return;
    const box = getBox(pageIdx, ref);
    if (!box) return;

    const [x, y, w, h] = box;
    const padLeft = opts.padLeft || 0;
    const padRight = opts.padRight ?? 3;
    const availW = Math.max(4, w - padLeft - padRight);
    const maxFs = opts.fontSize || Math.min(7.8, Math.max(4.8, h * 0.72));
    const minFs = opts.minSize || 3.8;

    let fs = maxFs;
    while (fs > minFs && boldFont.widthOfTextAtSize(safe, fs) > availW) {
      fs = +(fs - 0.25).toFixed(2);
    }

    const finalStr = truncarAlAncho(boldFont, safe, fs, availW);
    if (!finalStr) return;

    const tw = boldFont.widthOfTextAtSize(finalStr, fs);
    const capH = boldFont.heightAtSize(fs, { descender: false });
    const align = opts.align || 'center';

    let drawX = x + padLeft + 1.5;
    if (align === 'center') {
      drawX = x + padLeft + Math.max(0, (availW - tw) / 2);
    } else if (align === 'right') {
      drawX = x + padLeft + Math.max(0, availW - tw);
    }
    const drawY = y + Math.max(0.5, (h - capH) / 2);

    pages[pageIdx].drawText(finalStr, {
      x: drawX,
      y: drawY,
      size: fs,
      font: boldFont
    });
  };

  const wrap = (pageIdx, ref, val, maxLines = 2, opts = {}) => {
    const safe = sanitizePdfText(val);
    if (!safe) return;
    const box = getBox(pageIdx, ref);
    if (!box) return;

    const [x, y, w, h] = box;
    const padLeft = opts.padLeft || 0;
    const padRight = opts.padRight ?? 6;
    const availW = Math.max(6, w - padLeft - padRight);
    const baseMax = opts.fontSize || Math.min(7.4, Math.max(4.6, h * 0.68));
    if (boldFont.widthOfTextAtSize(safe, baseMax) <= availW || maxLines <= 1) {
      txt(pageIdx, ref, safe, opts);
      return;
    }

    const minFs = opts.minSize || 3.5;
    let fs = Math.min(baseMax, (h - 1.0) / (maxLines * 1.08));
    fs = Math.max(minFs, +fs.toFixed(2));
    let lines = dividirLineasPdf(boldFont, safe, fs, availW, maxLines);

    // Ajustar tamaño ligeramente si faltó texto en la última línea y aún se puede encoger
    let fullChars = lines.join(' ').length;
    while (fullChars < safe.length && fs > minFs) {
      const nextFs = +(fs - 0.25).toFixed(2);
      if (nextFs < minFs) break;
      const tryLines = dividirLineasPdf(boldFont, safe, nextFs, availW, maxLines);
      fs = nextFs;
      lines = tryLines;
      fullChars = lines.join(' ').length;
      if (fullChars >= safe.length) break;
    }

    const lineGap = fs * 1.12;
    const capH = boldFont.heightAtSize(fs, { descender: false });
    const blockH = capH + (lines.length - 1) * lineGap;
    const topBaseline = y + (h + blockH) / 2 - capH;
    const align = opts.align || 'center';

    lines.forEach((ln, idx) => {
      const tw = boldFont.widthOfTextAtSize(ln, fs);
      const drawX = align === 'center'
        ? x + padLeft + Math.max(1, (availW - tw) / 2)
        : x + padLeft + 2;
      const drawY = topBaseline - idx * lineGap;
      pages[pageIdx].drawText(ln, {
        x: drawX,
        y: drawY,
        size: fs,
        font: boldFont
      });
    });
  };

  const drawLines = (pageIdx, refs, val, opts = {}) => {
    const safe = sanitizePdfText(val);
    if (!safe || !refs.length) return;
    const firstBox = getBox(pageIdx, refs[0]);
    if (!firstBox) return;
    const padLeft = opts.padLeft || 0;
    const padRight = opts.padRight ?? 8;
    const fs = opts.fontSize || 6.2;
    const availW = Math.max(12, firstBox[2] - padLeft - padRight);
    const lines = dividirLineasPdf(boldFont, safe, fs, availW, refs.length);
    for (let i = 0; i < lines.length && i < refs.length; i++) {
      txt(pageIdx, refs[i], lines[i], { align: 'left', fontSize: fs, minSize: opts.minSize || 3.8, padLeft, padRight });
    }
  };

  const chk = (pageIdx, ref, isChecked, opts = {}) => {
    if (!isChecked) return;
    const box = getBox(pageIdx, ref);
    if (!box) return;
    const [x, y, w, h] = box;
    const fs = opts.fontSize || Math.min(9.0, Math.max(5.5, Math.min(w, h) * 0.72));
    const tw = boldFont.widthOfTextAtSize('X', fs);
    const capH = boldFont.heightAtSize(fs, { descender: false });
    const drawX = x + Math.max(0.5, (w - tw) / 2);
    const drawY = y + Math.max(0.5, (h - capH) / 2);
    pages[pageIdx].drawText('X', {
      x: drawX,
      y: drawY,
      size: fs,
      font: boldFont
    });
  };

  return { txt, wrap, drawLines, chk };
}

function drawGeneralAnverso({ txt, wrap, drawLines, chk }, datosObj, ctx) {
  const { up } = ctx;
  const p = 0;

  wrap(p, 'V4', up(datosObj.diagnostico_cie10), 1, { fontSize: 6.8 });
  wrap(p, 'N6', ctx.estabUp, 2, { minSize: 4.0 });
  txt(p, 'AC6', ctx.fa.diaPad);
  txt(p, 'AF6', ctx.fa.mesPad);
  txt(p, 'AJ6', ctx.fa.ano);
  txt(p, 'L8', ctx.provEstUp);
  txt(p, 'Q8', ctx.cantEstUp);
  txt(p, 'Z8', ctx.parrEstUp);

  txt(p, 'E11', ctx.ape1);
  txt(p, 'N11', ctx.ape2);
  txt(p, 'T11', ctx.nom1);
  txt(p, 'Z11', ctx.nom2);
  chk(p, 'AL11', ctx.sexoUp === 'MASCULINO');
  chk(p, 'AM11', ctx.sexoUp === 'FEMENINO');

  txt(p, 'D14', ctx.edadAnos);
  txt(p, 'G14', ctx.edadMeses);
  txt(p, 'J14', ctx.edadDias);
  txt(p, 'Q14', up(datosObj.estado_civil));
  txt(p, 'X14', up(datosObj.etnia));
  txt(p, 'AF14', up(datosObj.escolaridad));
  txt(p, 'F16', up(datosObj.ocupacion), { align: 'left' });
  txt(p, 'AD16', datosObj.telefono || '');

  txt(p, 'I18', ctx.provRes);
  txt(p, 'S18', ctx.cantRes);
  txt(p, 'AC18', ctx.parrRes);
  wrap(p, 'I20', ctx.dirCompletaRes, 2, { align: 'left', fontSize: 6.8, minSize: 3.4 });
  txt(p, 'M22', ctx.repNombreCompleto, { align: 'left' });

  txt(p, 'S24', datosObj.hora_inicio_sintomas || '');
  txt(p, 'V24', ctx.fs.diaPad);
  txt(p, 'Y24', ctx.fs.mesPad);
  txt(p, 'AB24', ctx.fs.ano);

  txt(p, 'S26', datosObj.hora_sintoma_relevante || '');
  txt(p, 'V26', ctx.fr.diaPad);
  txt(p, 'Y26', ctx.fr.mesPad);
  txt(p, 'AB26', ctx.fr.ano);
  txt(p, 'AG26', datosObj.num_dias_sintomas || '');
  txt(p, 'L27', up(datosObj.cual_sintoma), { align: 'left' });

  const mapSintomas = {
    M29: 'adenopatias', M30: 'alt_neuro_periferico', M31: 'alt_neuro_central', M32: 'anorexia',
    M33: 'apnea', M34: 'artralgia', M35: 'ascitis', M36: 'cefalea',
    V29: 'cianosis', V30: 'convulsiones', V31: 'deshidratacion', V32: 'diarrea',
    V33: 'dif_respiratoria', V34: 'dolor_abdominal', V35: 'dolor_garganta', V36: 'erupcion',
    AE29: 'escalofrios', AE30: 'espasmo', AE31: 'estridor', AE32: 'fiebre',
    AE33: 'ictericia', AE34: 'mialgias', AE35: 'nauseas', AE36: 'paralisis',
    AM29: 'prurito', AM30: 'rigidez', AM31: 'sangrados', AM32: 'tos',
    AM33: 'trismus', AM34: 'vision_borrosa', AM35: 'oncocercomas', AM36: 'sudoracion'
  };
  Object.entries(mapSintomas).forEach(([ref, key]) => {
    chk(p, ref, Boolean(datosObj[key]));
  });
  txt(p, 'H37', up(datosObj.otros_signos), { align: 'left' });

  const caracTxt = up(datosObj.aplica_caracterizar_signos) === 'SI' ? up(datosObj.caracterizar_signos) : '';
  drawLines(p, Array.from({ length: 10 }, (_, i) => `C${40 + i}`), caracTxt, { fontSize: 6.2, padRight: 8 });

  const tratSi = up(datosObj.recibio_tratamiento) === 'SI';
  chk(p, 'I51', tratSi);
  chk(p, 'K51', up(datosObj.recibio_tratamiento) === 'NO');
  txt(p, 'P51', tratSi ? up(datosObj.especificar_tratamiento) : '', { align: 'left' });
  txt(p, 'AJ51', tratSi ? up(datosObj.tiempo_tratamiento) : '');

  const evoUp = up(datosObj.evolucion);
  chk(p, 'L53', evoUp === 'MEJORÓ' || evoUp === 'MEJORO');
  chk(p, 'L54', evoUp === 'IGUALES CONDICIONES');
  chk(p, 'L55', evoUp === 'EMPEORÓ' || evoUp === 'EMPEORO');

  const lugTUp = up(datosObj.lugar_tratamiento);
  chk(p, 'Y53', tratSi && lugTUp === 'DOMICILIO');
  chk(p, 'AH53', tratSi && lugTUp === 'UNIDADES DE SALUD DEL MSP');
  chk(p, 'Y54', tratSi && lugTUp === 'FARMACIA');
  chk(p, 'AH54', tratSi && lugTUp.includes('SECTOR P'));
  chk(p, 'AC55', tratSi && lugTUp === 'UNIDADES DE SALUD PRIVADAS');

  const ctrlUp = up(datosObj.asistio_controles);
  chk(p, 'G57', tratSi && ctrlUp === 'SI');
  chk(p, 'J57', tratSi && ctrlUp === 'NO');
  txt(p, 'S57', (tratSi && ctrlUp === 'SI') ? (datosObj.cuantos_controles || '') : '');
  txt(p, 'Z57', tratSi ? up(datosObj.quien_receto) : '', { align: 'left' });

  const hospSi = ctx.hospUp === 'SI';
  chk(p, 'G60', hospSi);
  chk(p, 'I60', ctx.hospUp === 'NO');
  txt(p, 'Q60', hospSi ? ctx.fh.diaPad : '');
  txt(p, 'T60', hospSi ? ctx.fh.mesPad : '');
  txt(p, 'W60', hospSi ? ctx.fh.ano : '');
  txt(p, 'AB60', hospSi ? ctx.hcEfectiva : '');
  txt(p, 'AH60', hospSi ? up(datosObj.servicio_hosp) : '');
  txt(p, 'H63', hospSi ? up(datosObj.nombre_hospital) : '', { align: 'left', padRight: 10, minSize: 3.4 });
  chk(p, 'X63', hospSi && ctx.redPrivUp === 'SI');
  chk(p, 'Z63', hospSi && ctx.redPrivUp === 'NO');
  chk(p, 'AG63', hospSi && ctx.uciUp === 'SI');
  chk(p, 'AI63', hospSi && ctx.uciUp === 'NO');

  chk(p, 'J65', ctx.condEgUp === 'VIVO');
  chk(p, 'N65', ctx.esFallecido);
  txt(p, 'AF65', ctx.esFallecido ? ctx.ff.diaPad : '');
  txt(p, 'AI65', ctx.esFallecido ? ctx.ff.mesPad : '');
  txt(p, 'AL65', ctx.esFallecido ? ctx.ff.ano : '');

  const vacUp = up(datosObj.antecedente_vacunal);
  chk(p, 'J67', vacUp === 'SI');
  chk(p, 'M67', vacUp === 'NO');
  chk(p, 'Q67', vacUp === 'DESCONOCE');
  const mapVac = {
    D69: 'bcg', F69: 'hb', I69: 'rota', L69: 'opv',
    O69: 'penta', T69: 'influenza', AG69: 'neumococo_conj', AJ69: 'sr',
    D71: 'fa', F71: 'dt', I71: 'dpt', L71: 'dt_adulto',
    O71: 'srp', T71: 'varicela', AG71: 'neumococo_poli'
  };
  if (vacUp === 'SI') {
    Object.entries(mapVac).forEach(([ref, k]) => chk(p, ref, Boolean(datosObj[k])));
    txt(p, 'AK71', up(datosObj.otras_vacunas), { align: 'left' });
    txt(p, 'J73', ctx.fv.diaPad);
    txt(p, 'M73', ctx.fv.mesPad);
    txt(p, 'P73', ctx.fv.ano);
    txt(p, 'AG73', up(datosObj.num_dosis));

    const fInfoUp = up(datosObj.fuente_info);
    chk(p, 'P76', fInfoUp.includes('TARJETA'));
    chk(p, 'AB76', fInfoUp.includes('REGISTRO'));
    chk(p, 'AH76', fInfoUp === 'VERBAL');
  }

  chk(p, 'K78', !ctx.expNinguno && datosObj.exp_animal_vivo);
  chk(p, 'R78', !ctx.expNinguno && datosObj.exp_animal_muerto);
  chk(p, 'X78', !ctx.expNinguno && datosObj.exp_agua_suelo);
  chk(p, 'AC78', !ctx.expNinguno && datosObj.exp_basurales);
  chk(p, 'AH78', ctx.expNinguno);

  chk(p, 'K80', !ctx.expNinguno && datosObj.exp_metanol);
  chk(p, 'R80', !ctx.expNinguno && datosObj.exp_persona_sint);
  chk(p, 'V80', !ctx.expNinguno && datosObj.exp_alimentos);
  chk(p, 'AC80', !ctx.expNinguno && datosObj.exp_plaguicidas);
  txt(p, 'AG80', !ctx.expNinguno ? up(datosObj.exp_otros) : '', { align: 'left' });

  chk(p, 'L82', !ctx.expNinguno && datosObj.exp_metales_pesados);
  chk(p, 'R82', !ctx.expNinguno && datosObj.exp_solventes);

  txt(p, 'D84', !ctx.expNinguno ? up(datosObj.lugar_contacto) : '', { align: 'center', padRight: 6, minSize: 3.4 });
  txt(p, 'K84', !ctx.expNinguno ? up(datosObj.forma_contacto) : '', { align: 'center', padRight: 6, minSize: 3.4 });
  txt(p, 'U84', !ctx.expNinguno ? up(datosObj.origen_objeto) : '', { align: 'left', padRight: 6, minSize: 3.4 });
  txt(p, 'H87', !ctx.expNinguno ? ctx.fc.diaPad : '');
  txt(p, 'K87', !ctx.expNinguno ? ctx.fc.mesPad : '');
  txt(p, 'N87', !ctx.expNinguno ? ctx.fc.ano : '');
  txt(p, 'S87', !ctx.expNinguno ? (datosObj.hora_contacto || '') : '');
}

function drawGeneralReverso({ txt, wrap, drawLines, chk }, datosObj, ctx) {
  const { up } = ctx;
  const p = 1;

  const habAgua = !ctx.expNinguno && (datosObj.exp_agua_suelo || datosObj.exp_alimentos);
  const esProcStd = ['CASA', 'RESTAURANTE', 'CALLE', 'REUNIÓN SOCIAL', 'REUNION SOCIAL'].includes(ctx.procAguaVal);
  chk(p, 'E90', habAgua && ctx.procAguaVal === 'CASA');
  chk(p, 'K90', habAgua && ctx.procAguaVal === 'RESTAURANTE');
  chk(p, 'O90', habAgua && ctx.procAguaVal === 'CALLE');
  chk(p, 'U90', habAgua && (ctx.procAguaVal === 'REUNIÓN SOCIAL' || ctx.procAguaVal === 'REUNION SOCIAL'));
  txt(p, 'Z90', (habAgua && ctx.procAguaVal && !esProcStd) ? ctx.procAguaVal : '', { align: 'left' });

  const esTipoStd = [
    'OCUPACIONAL', 'DESCONOCIDA', 'INTENCIONAL SUICIDA', 'INTENTO SUICIDA',
    'INTENCIONAL HOMICIDA', 'INTENTO HOMICIDA', 'REACCIÓN ADVERSA', 'REACCION ADVERSA', 'ACCIDENTAL'
  ].includes(ctx.tipoExpVal);
  chk(p, 'L92', !ctx.expNinguno && ctx.tipoExpVal === 'OCUPACIONAL');
  chk(p, 'T92', !ctx.expNinguno && ctx.tipoExpVal === 'DESCONOCIDA');
  chk(p, 'Z92', !ctx.expNinguno && (ctx.tipoExpVal === 'INTENCIONAL SUICIDA' || ctx.tipoExpVal === 'INTENTO SUICIDA'));
  chk(p, 'AF92', !ctx.expNinguno && (ctx.tipoExpVal === 'INTENCIONAL HOMICIDA' || ctx.tipoExpVal === 'INTENTO HOMICIDA'));
  chk(p, 'AK92', !ctx.expNinguno && (ctx.tipoExpVal === 'REACCIÓN ADVERSA' || ctx.tipoExpVal === 'REACCION ADVERSA'));
  chk(p, 'L93', !ctx.expNinguno && ctx.tipoExpVal === 'ACCIDENTAL');
  txt(p, 'R93', (!ctx.expNinguno && ctx.tipoExpVal && !esTipoStd) ? ctx.tipoExpVal : '', { align: 'left' });

  chk(p, 'K95', up(datosObj.transfusion) === 'SI');
  chk(p, 'M95', up(datosObj.transfusion) === 'NO');
  chk(p, 'S95', ctx.sexoUp !== 'MASCULINO' && ctx.embUp === 'SI');
  chk(p, 'U95', ctx.sexoUp !== 'MASCULINO' && ctx.embUp === 'NO');
  txt(p, 'AA95', ctx.semGest);
  chk(p, 'AK95', up(datosObj.quimioterapia) === 'SI');
  chk(p, 'AM95', up(datosObj.quimioterapia) === 'NO');

  chk(p, 'J97', ctx.viajeSi);
  chk(p, 'L97', up(datosObj.realizo_viaje) === 'NO');
  txt(p, 'O97', ctx.viajeSi ? ctx.lugarViajeUp : '', { align: 'left' });
  txt(p, 'AB97', ctx.viajeSi ? ctx.fvd.diaPad : '');
  txt(p, 'AE97', ctx.viajeSi ? ctx.fvd.mesPad : '');
  txt(p, 'AH97', ctx.viajeSi ? ctx.fvd.ano : '');
  txt(p, 'AB98', ctx.viajeSi ? ctx.fvh.diaPad : '');
  txt(p, 'AE98', ctx.viajeSi ? ctx.fvh.mesPad : '');
  txt(p, 'AH98', ctx.viajeSi ? ctx.fvh.ano : '');

  const otrosEnfSi = up(datosObj.otros_enfermos) === 'SI';
  const dondeUp = up(datosObj.donde_enfermos).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  chk(p, 'K100', otrosEnfSi);
  chk(p, 'M100', up(datosObj.otros_enfermos) === 'NO');
  chk(p, 'Q100', otrosEnfSi && dondeUp === 'CASA');
  chk(p, 'T100', otrosEnfSi && dondeUp === 'BARRIO');
  chk(p, 'Y100', otrosEnfSi && dondeUp.includes('TRABAJO'));
  chk(p, 'AE100', otrosEnfSi && dondeUp.includes('ESTABLECIMIENTO'));
  chk(p, 'AI100', otrosEnfSi && dondeUp === 'DESCONOCIDO');
  chk(p, 'AL100', otrosEnfSi && dondeUp === 'OTRO');
  if (otrosEnfSi && dondeUp === 'OTRO' && datosObj.donde_enfermos_otro) {
    txt(p, 'AA101', up(datosObj.donde_enfermos_otro), { align: 'left', padLeft: 12 });
  }

  chk(p, 'K103', ctx.tipoCasoUp === 'AUTOCTONO');
  chk(p, 'P103', ctx.tipoCasoUp === 'IMPORTADO');
  chk(p, 'U103', ctx.tipoCasoUp === 'INTRODUCIDO');
  chk(p, 'Z103', ctx.tipoCasoUp === 'INDICATIVO');
  chk(p, 'AE103', ctx.tipoCasoUp === 'INDUCIDO');
  chk(p, 'AJ103', ctx.tipoCasoUp === 'NO APLICA');

  const comorSi = up(datosObj.comorbilidades) === 'SI';
  chk(p, 'K105', comorSi);
  chk(p, 'N105', up(datosObj.comorbilidades) === 'NO');
  txt(p, 'S105', comorSi ? up(datosObj.especificar_comor) : '', { align: 'left' });

  const mapHep = {
    O107: 'hep_fr_madre_vhb', S107: 'hep_fr_transfusiones', W107: 'hep_fr_hemodialisis',
    AC107: 'hep_fr_trasplante', AI107: 'hep_fr_drogas',
    L109: 'hep_fr_tatuajes', S109: 'hep_fr_sexo_hombres', Z109: 'hep_fr_sexo_mujeres', AG109: 'hep_fr_sexo_hm',
    N111: 'hep_fr_pinchazos', W111: 'hep_fr_cepillos', AE111: 'hep_fr_madre_vhc', AH111: 'hep_fr_cirugias',
    L113: 'hep_fr_dentales',
    V113: 'hep_mt_materno', AA113: 'hep_mt_horizontal', AE113: 'hep_mt_sexual', AM113: 'hep_mt_transfusiones',
    V115: 'hep_mt_percutanea', AA115: 'hep_mt_nosocomial'
  };
  Object.entries(mapHep).forEach(([ref, k]) => chk(p, ref, ctx.hepAplica && Boolean(datosObj[k])));

  const partesFactores = [
    up(datosObj.carac_factores),
    up(datosObj.obs_epidemiologicas),
    ctx.hepAplica ? up(datosObj.hep_otros_txt) : ''
  ].filter(Boolean).join(' | ');
  drawLines(p, Array.from({ length: 6 }, (_, i) => `C${117 + i}`), partesFactores, { fontSize: 6.0, padRight: 8 });

  for (let i = 0; i < ctx.todosContactos.length; i++) {
    const r2 = 126 + i;
    const c = ctx.todosContactos[i] || {};
    const hasNom = Boolean(c.nombre && String(c.nombre).trim());
    if (!hasNom) continue;
    const cSexo = up(c.sexo);
    const dirVal = up(c.dir !== undefined ? c.dir : c.direccion);
    const enfermoSi = up(c.enfermo) === 'SI';
    wrap(p, `C${r2}`, up(c.nombre), 2, { align: 'left', fontSize: 5.2, minSize: 3.5, padRight: 4 });
    txt(p, `J${r2}`, c.edad || '', { fontSize: 5.5 });
    chk(p, `L${r2}`, cSexo === 'M', { fontSize: 5.8 });
    chk(p, `M${r2}`, cSexo === 'F', { fontSize: 5.8 });
    wrap(p, `N${r2}`, up(c.relacion), 2, { align: 'center', fontSize: 5.2, minSize: 3.5, padRight: 4 });
    wrap(p, `S${r2}`, dirVal, 2, { align: 'left', fontSize: 5.0, minSize: 3.4, padRight: 4 });
    wrap(p, `Z${r2}`, up(c.lugar), 2, { align: 'center', fontSize: 5.0, minSize: 3.4, padRight: 4 });
    chk(p, `AC${r2}`, enfermoSi, { fontSize: 5.8 });
    chk(p, `AD${r2}`, !enfermoSi, { fontSize: 5.8 });
    if (enfermoSi) {
      txt(p, `AE${r2}`, c.fecha || '', { fontSize: 5.1, minSize: 3.6, padRight: 2 });
      wrap(p, `AG${r2}`, up(c.obs), 2, { align: 'left', fontSize: 5.0, minSize: 3.4, padRight: 4 });
    }
  }

  chk(p, 'L139', ctx.muestraSi);
  chk(p, 'N139', up(datosObj.muestra) === 'NO');
  txt(p, 'R139', ctx.muestraSi ? ctx.fm.diaPad : '');
  txt(p, 'U139', ctx.muestraSi ? ctx.fm.mesPad : '');
  txt(p, 'X139', ctx.muestraSi ? ctx.fm.ano : '');
  chk(p, 'AH139', ctx.muestraSi && up(datosObj.antes_tratamiento) === 'SI');
  chk(p, 'AJ139', ctx.muestraSi && up(datosObj.antes_tratamiento) === 'NO');

  txt(p, 'I141', ctx.muestraSi ? [ctx.resUp, up(datosObj.agente)].filter(Boolean).join(' - ') : '', { align: 'left' });
  txt(p, 'S141', ctx.muestraSi ? up(datosObj.tecnica) : '', { align: 'left' });
  txt(p, 'AE141', ctx.muestraSi ? up(datosObj.tipo_muestra) : '', { align: 'left' });
  txt(p, 'G143', ctx.muestraSi ? ctx.resUp : '');

  chk(p, 'W143', ctx.hospUp === 'SI' && ctx.uciUp !== 'SI');
  chk(p, 'Y143', ctx.hospUp === 'SI' && ctx.uciUp === 'SI');
  chk(p, 'AC143', ctx.hospUp === 'NO' && Boolean(datosObj.fecha_atencion));

  chk(p, 'R145', ctx.condEgUp === 'VIVO');
  chk(p, 'W145', ctx.condEgUp === 'CON DISCAPACIDAD');
  chk(p, 'Z145', ctx.esFallecido);

  chk(p, 'AJ145', ctx.resUp === 'NEGATIVO');
  chk(p, 'E147', ctx.resUp === 'DUDOSO' || ctx.resUp === 'NO CONCLUYENTE');
  chk(p, 'I147', ctx.resUp === 'POSITIVO' || ctx.confUp !== '');

  chk(p, 'L147', ctx.hepAplica && ctx.hepExpoUp.includes('CON RIESGO'));
  chk(p, 'O147', ctx.hepAplica && ctx.hepExpoUp.includes('SIN RIESGO'));

  chk(p, 'U147', ctx.esaviAplica && ctx.esaviClasifUp.includes('VACUNA'));
  chk(p, 'Y147', ctx.esaviAplica && ctx.esaviClasifUp.includes('COINCIDENTE'));
  chk(p, 'AC147', ctx.esaviAplica && ctx.esaviClasifUp.includes('NO CONCL'));
  chk(p, 'AK147', ctx.esaviAplica && (ctx.esaviClasifUp.includes('ESTRATEGIA') || ctx.esaviClasifUp.includes('PROGRAMA')));

  chk(p, 'AE149', ctx.confUp.includes('LAB'));
  chk(p, 'AE150', ctx.confUp.includes('CL'));
  chk(p, 'AE151', ctx.confUp.includes('NEXO'));

  chk(p, 'G151', ctx.tipoBroteUp.includes('AISLADO'));
  chk(p, 'O151', ctx.tipoBroteUp.includes('BROTE'));
}

function drawGeneralEpi1({ txt, wrap, chk }, datosObj, ctx) {
  const { up } = ctx;
  const p = 2;
  const colsCedula = ['S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z', 'AA', 'AB'];

  txt(p, 'Z2', ctx.semanaEpi, { fontSize: 9.0 });

  chk(p, 'D6', ctx.instUp === 'MSP' || ctx.instUp.includes('SALUD PUBLICA') || ctx.instUp.includes('SALUD PÚBLICA'));
  chk(p, 'E6', ctx.instUp === 'IESS' || ctx.instUp.includes('SEGURIDAD SOCIAL'));
  chk(p, 'F6', ctx.instUp === 'FFAA' || ctx.instUp === 'ISSFA' || ctx.instUp.includes('FUERZAS ARMADAS'));
  chk(p, 'G6', ctx.instUp === 'POL' || ctx.instUp === 'ISSPOL' || ctx.instUp.includes('POLIC'));
  chk(p, 'H6', ctx.instUp.includes('JBG') || ctx.instUp.includes('BENEFICENCIA'));
  chk(p, 'I6', ctx.instUp === 'MEC' || ctx.instUp.includes('EDUCAC'));
  chk(p, 'J6', ctx.instUp === 'DRS');
  chk(p, 'K6', ctx.instUp.includes('PRIV'));
  chk(p, 'L6', ctx.instUp === 'ONG' || ctx.instUp.includes('FUNDAC'));

  wrap(p, 'V6', ctx.estabUp, 2, { minSize: 4.0 });
  txt(p, 'F8', ctx.zonaNum);
  txt(p, 'I8', ctx.provEstUp);
  txt(p, 'O8', ctx.cantEstUp);
  txt(p, 'S8', ctx.parrEstUp);
  txt(p, 'X8', ctx.distrito);

  txt(p, 'G11', ctx.fa.diaPad);
  txt(p, 'I11', ctx.fa.mesPad);
  txt(p, 'K11', ctx.fa.ano);
  txt(p, 'U11', ctx.fa.diaPad);
  txt(p, 'W11', ctx.fa.mesPad);
  txt(p, 'Y11', ctx.fa.ano);

  txt(p, 'G13', ctx.medicoNombre, { align: 'left' });
  txt(p, 'S13', ctx.medicoCargo);

  txt(p, 'D16', ctx.ape1);
  txt(p, 'G16', ctx.ape2);
  txt(p, 'J16', ctx.nom1);
  txt(p, 'M16', ctx.nom2);
  colsCedula.forEach((col, idx) => {
    if (ctx.ced[idx]) txt(p, `${col}16`, ctx.ced[idx], { fontSize: 8.0 });
  });

  txt(p, 'H18', ctx.hc);
  txt(p, 'S18', up(datosObj.nacionalidad));

  chk(p, 'D20', ctx.sexoUp === 'MASCULINO');
  chk(p, 'F20', ctx.sexoUp === 'FEMENINO');
  txt(p, 'O20', ctx.fn.diaPad);
  txt(p, 'P20', ctx.fn.mesPad);
  txt(p, 'Q20', ctx.fn.ano, { fontSize: 5.5, minSize: 3.6 });
  txt(p, 'W20', ctx.edadAnos);
  txt(p, 'Y20', ctx.edadMeses);
  txt(p, 'AA20', ctx.edadDias);

  txt(p, 'F22', up(datosObj.ocupacion), { align: 'left' });
  txt(p, 'T22', up(datosObj.etnia));

  txt(p, 'D24', ctx.repNomParts.ape1);
  txt(p, 'G24', ctx.repNomParts.ape2);
  txt(p, 'J24', ctx.repNomParts.nom1);
  txt(p, 'M24', ctx.repNomParts.nom2);
  colsCedula.forEach((col, idx) => {
    if (ctx.cedRep[idx]) txt(p, `${col}24`, ctx.cedRep[idx], { fontSize: 8.0 });
  });

  txt(p, 'F27', ctx.paisRes);
  txt(p, 'K27', ctx.provRes);
  txt(p, 'Q27', ctx.cantRes);
  txt(p, 'U27', ctx.parrRes);
  wrap(p, 'E29', ctx.dirCompletaRes, 2, { align: 'left', fontSize: 6.5, minSize: 3.6 });
  txt(p, 'V29', datosObj.telefono || '');

  txt(p, 'G31', ctx.paisProb);
  txt(p, 'K31', ctx.provProb);
  txt(p, 'Q31', ctx.cantProb);
  txt(p, 'U31', ctx.parrProb);
  wrap(p, 'E33', ctx.dirProb, 2, { align: 'left', fontSize: 6.5, minSize: 3.6 });

  chk(p, 'F35', ctx.viajeSi);
  chk(p, 'H35', up(datosObj.realizo_viaje) === 'NO');
  txt(p, 'N35', ctx.viajeSi ? ctx.lugarViajeUp : '');
  txt(p, 'W35', ctx.viajeSi ? ctx.fvd.diaPad : '');
  txt(p, 'Y35', ctx.viajeSi ? ctx.fvd.mesPad : '');
  txt(p, 'AA35', ctx.viajeSi ? ctx.fvd.ano : '');

  txt(p, 'G37', ctx.fs.diaPad);
  txt(p, 'I37', ctx.fs.mesPad);
  txt(p, 'K37', ctx.fs.ano);
  wrap(p, 'Q38', up(datosObj.diagnostico_cie10), 2, { fontSize: 6.8, padLeft: 4, padRight: 6, minSize: 3.5 });

  const vacUp = up(datosObj.antecedente_vacunal);
  chk(p, 'G41', vacUp === 'SI');
  chk(p, 'I41', vacUp === 'NO');
  chk(p, 'M41', vacUp === 'DESCONOCE');

  chk(p, 'R41', ctx.esaviAplica && ctx.esaviGraveUp === 'SI');
  chk(p, 'T41', ctx.esaviAplica && ctx.esaviGraveUp === 'NO');

  if (vacUp === 'SI') {
    wrap(p, 'E43', ctx.vacunasLista, 2, { minSize: 3.4 });
    txt(p, 'M43', up(datosObj.num_dosis));
    txt(p, 'S43', ctx.fv.diaPad);
    txt(p, 'U43', ctx.fv.mesPad);
    txt(p, 'W43', ctx.fv.ano);
  }

  chk(p, 'G45', ctx.sexoUp !== 'MASCULINO' && ctx.embUp === 'SI');
  chk(p, 'I45', ctx.sexoUp !== 'MASCULINO' && ctx.embUp === 'NO');
  txt(p, 'U45', ctx.semGest);

  chk(p, 'F48', ctx.muestraSi);
  chk(p, 'H48', up(datosObj.muestra) === 'NO');
  if (ctx.muestraSi) {
    txt(p, 'J49', up(datosObj.tipo_muestra), { align: 'left', padLeft: 17 });
    txt(p, 'Q49', ctx.fm.diaPad);
    txt(p, 'S49', ctx.fm.mesPad);
    txt(p, 'U49', ctx.fm.ano);
    txt(p, 'W49', ctx.fm.diaPad);
    txt(p, 'Y49', ctx.fm.mesPad);
    txt(p, 'AA49', ctx.fm.ano);
    txt(p, 'C51', ctx.estabUp || ctx.instUp, { align: 'left', minSize: 3.8 });
    txt(p, 'J53', ctx.medicoNombre, { align: 'left', padLeft: 4, padRight: 6, minSize: 3.5 });

    txt(p, 'C57', up(datosObj.tipo_muestra), { align: 'left', padLeft: 14 });
    txt(p, 'H57', ctx.fm.diaPad);
    txt(p, 'J57', ctx.fm.mesPad);
    txt(p, 'L57', ctx.fm.ano);
    chk(p, 'N57', up(datosObj.muestra_adecuada) === 'SI');
    chk(p, 'O57', up(datosObj.muestra_adecuada) === 'NO');

    chk(p, 'F62', ctx.resUp === 'POSITIVO');
    chk(p, 'J62', ctx.resUp === 'NEGATIVO');
    chk(p, 'O62', ctx.resUp === 'DUDOSO' || ctx.resUp === 'INDETERMINADO');
    chk(p, 'H63', ctx.resUp === 'NO PROCESADA');
    txt(p, 'U62', up(datosObj.agente), { align: 'left' });
    txt(p, 'U63', up(datosObj.tecnica), { align: 'left' });
  }
  txt(p, 'E64', up(datosObj.obs_epidemiologicas), { align: 'left' });

  txt(p, 'AB66', String(ctx.totalSintomaticos));

  chk(p, 'J69', ctx.hospUp === 'NO' && Boolean(datosObj.fecha_atencion));
  chk(p, 'J70', ctx.hospUp === 'SI' && ctx.uciUp !== 'SI');
  chk(p, 'J71', ctx.hospUp === 'SI' && ctx.uciUp === 'SI');

  chk(p, 'Z69', ctx.condEgUp === 'VIVO');
  chk(p, 'Z70', ctx.condEgUp === 'CON DISCAPACIDAD');
  chk(p, 'Z71', ctx.esFallecido);
  if (ctx.esFallecido) {
    txt(p, 'L72', ctx.ff.diaPad);
    txt(p, 'N72', ctx.ff.mesPad);
    txt(p, 'P72', ctx.ff.ano);
  }

  chk(p, 'I74', ctx.resUp === 'POSITIVO' || ctx.confUp !== '');
  chk(p, 'L74', ctx.resUp === 'NEGATIVO');
  chk(p, 'P74', ctx.resUp === 'DUDOSO' || ctx.resUp === 'NO CONCLUYENTE');

  if (ctx.hepAplica) {
    chk(p, 'F76', ctx.hepExpoUp.includes('CON RIESGO'));
    chk(p, 'I76', ctx.hepExpoUp.includes('SIN RIESGO'));
    wrap(p, 'N77', ctx.hepFactoresResumen, 2, { align: 'left', fontSize: 5.0, minSize: 3.4, padRight: 10 });
  }

  chk(p, 'H78', ctx.confUp.includes('LAB'));
  chk(p, 'H79', ctx.confUp.includes('CL'));
  chk(p, 'H80', ctx.confUp.includes('NEXO'));

  chk(p, 'M79', ctx.tipoCasoUp === 'IMPORTADO');
  chk(p, 'P79', ctx.tipoCasoUp === 'AUTOCTONO');
  chk(p, 'S79', ctx.tipoCasoUp === 'NO APLICA');

  if (ctx.esaviAplica) {
    chk(p, 'M81', ctx.esaviClasifUp.includes('VACUNA'));
    chk(p, 'S81', ctx.esaviClasifUp.includes('ESTRATEGIA') || ctx.esaviClasifUp.includes('PROGRAMA'));
    chk(p, 'W81', ctx.esaviClasifUp.includes('NO CONCL'));
    chk(p, 'AA81', ctx.esaviClasifUp.includes('COINCIDENTE'));
  }
}

export async function procesarFichaEpiGeneralPdf(datosObj) {
  const pdfBytes = await obtenerBytesPlantilla('./formato_epi_general.pdf', 'epi_general_pdf');
  const pdfDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
  const pages = pdfDoc.getPages();
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const ctx = prepararContextoEpiGeneral(datosObj || {});
  const stamper = createPdfStamper(pages, boldFont);

  drawGeneralAnverso(stamper, datosObj || {}, ctx);
  drawGeneralReverso(stamper, datosObj || {}, ctx);
  drawGeneralEpi1(stamper, datosObj || {}, ctx);

  return pdfDoc;
}
