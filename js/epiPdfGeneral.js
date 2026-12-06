// js/epiPdfGeneral.js
// Generación local del PDF del formato epidemiológico general (Anverso, Reverso, EPI-1 Individual)

import {
  PDFDocument, StandardFonts
} from 'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/+esm';
import {
  obtenerBytesPlantilla,
  prepararContextoEpiGeneral,
  envolverLineasEstricto
} from './epiUtils.js';

const BOXES = {"p0":{"V4":[306.46,781.84,245.23,9.18],"N6":[202.82,763.49,92.07,9.18],"AC6":[389.41,763.49,23.53,9.18],"AF6":[431.82,763.49,38.72,9.18],"AJ6":[499.71,763.49,51.98,9.18],"L8":[178.11,745.14,66.95,9.18],"Q8":[245.06,745.14,109.65,9.18],"Z8":[354.71,745.14,185.41,9.18],"E11":[95.57,717.61,107.25,9.18],"N11":[202.82,717.61,80.51,9.18],"T11":[283.33,717.61,71.38,9.18],"Z11":[354.71,717.61,58.23,9.18],"AL11":[528.56,717.61,11.57,9.18],"AM11":[540.12,717.61,11.57,9.18],"D14":[84.01,690.09,21.94,9.18],"G14":[116.71,690.09,27.5,9.18],"J14":[152.99,690.09,25.11,9.18],"Q14":[245.06,690.09,49.84,9.18],"X14":[331.58,690.09,34.7,9.18],"AF14":[431.82,690.09,119.87,9.18],"F16":[105.94,671.74,225.63,9.18],"AD16":[400.97,671.74,150.71,9.18],"I18":[144.22,653.38,127.55,9.18],"S18":[271.76,653.38,117.64,9.18],"AC18":[389.41,653.38,162.28,9.18],"I20":[144.22,635.49,407.47,9.18],"M22":[190.07,617.14,361.62,9.18],"S24":[271.76,598.79,23.13,9.18],"V24":[306.46,598.79,25.11,9.18],"Y24":[343.14,598.79,23.13,9.18],"AB24":[377.84,598.79,23.13,9.18],"S26":[271.76,580.43,23.13,9.18],"V26":[306.46,580.43,25.11,9.18],"Y26":[343.14,580.43,23.13,9.18],"AB26":[377.84,580.43,23.13,9.18],"AG26":[456.59,580.43,23.44,9.18],"L27":[178.11,571.26,52.61,9.18],"M29":[190.07,552.91,12.75,9.18],"M30":[190.07,543.73,12.75,9.18],"M31":[190.07,534.56,12.75,9.18],"M32":[190.07,525.38,12.75,9.18],"M33":[190.07,516.2,12.75,9.18],"M34":[190.07,507.03,12.75,9.18],"M35":[190.07,497.85,12.75,9.18],"M36":[190.07,488.68,12.75,9.18],"V29":[306.46,552.91,13.55,9.18],"V30":[306.46,543.73,13.55,9.18],"V31":[306.46,534.56,13.55,9.18],"V32":[306.46,525.38,13.55,9.18],"V33":[306.46,516.2,13.55,9.18],"V34":[306.46,507.03,13.55,9.18],"V35":[306.46,497.85,13.55,9.18],"V36":[306.46,488.68,13.55,9.18],"AE29":[412.94,552.91,18.88,9.18],"AE30":[412.94,543.73,18.88,9.18],"AE31":[412.94,534.56,18.88,9.18],"AE32":[412.94,525.38,18.88,9.18],"AE33":[412.94,516.2,18.88,9.18],"AE34":[412.94,507.03,18.88,9.18],"AE35":[412.94,497.85,18.88,9.18],"AE36":[412.94,488.68,18.88,9.18],"AM29":[540.12,552.91,11.57,9.18],"AM30":[540.12,543.73,11.57,9.18],"AM31":[540.12,534.56,11.57,9.18],"AM32":[540.12,525.38,11.57,9.18],"AM33":[540.12,516.2,11.57,9.18],"AM34":[540.12,507.03,11.57,9.18],"AM35":[540.12,497.85,11.57,9.18],"AM36":[540.12,488.68,11.57,9.18],"H37":[134.64,479.5,254.77,9.18],"C40":[66.08,451.97,485.61,9.18],"C41":[66.08,445.56,485.61,6.42],"C42":[66.08,439.14,485.61,6.42],"C43":[66.08,432.71,485.61,6.42],"C44":[66.08,426.29,485.61,6.42],"C45":[66.08,419.87,485.61,6.42],"C46":[66.08,413.45,485.61,6.42],"C47":[66.08,407.03,485.61,6.42],"C48":[66.08,400.6,485.61,6.42],"C49":[66.08,394.18,485.61,6.42],"I51":[144.22,375.82,8.78,9.18],"K51":[166.14,375.82,11.96,9.18],"P51":[230.71,375.82,201.11,9.18],"AJ51":[499.71,375.82,51.98,9.18],"L53":[178.11,357.47,11.96,9.18],"L54":[178.11,348.3,11.96,9.18],"L55":[178.11,339.12,11.96,9.18],"Y53":[343.14,357.47,11.57,9.18],"AH53":[470.54,357.47,9.49,9.18],"Y54":[343.14,348.3,11.57,9.18],"AH54":[470.54,348.3,9.49,9.18],"AC55":[389.41,339.12,11.57,9.18],"G57":[116.71,320.77,17.93,9.18],"J57":[152.99,320.77,13.15,9.18],"S57":[271.76,320.77,23.13,9.18],"Z57":[354.71,320.77,196.98,9.18],"G60":[116.71,293.7,17.93,9.18],"I60":[144.22,293.7,8.78,9.18],"Q60":[245.06,293.7,26.71,9.18],"T60":[283.33,293.7,23.13,9.18],"W60":[320.01,293.7,23.13,9.18],"AB60":[377.84,293.7,53.98,9.18],"AH60":[470.54,293.7,81.15,9.18],"H63":[134.64,266.63,110.41,9.18],"X63":[331.58,266.63,11.57,9.18],"Z63":[354.71,266.63,11.57,9.18],"AG63":[456.59,266.63,13.95,9.18],"AI63":[480.03,266.63,19.68,9.18],"J65":[152.99,248.28,13.15,9.18],"N65":[202.82,248.28,14.74,9.18],"AF65":[431.82,248.28,38.72,9.18],"AI65":[480.03,248.28,36.96,9.18],"AL65":[528.56,248.28,23.13,9.18],"J67":[152.99,229.93,13.15,9.18],"M67":[190.07,229.93,12.75,9.18],"Q67":[245.06,229.93,15.14,9.18],"D69":[84.01,211.57,11.57,9.18],"F69":[105.94,211.57,10.77,9.18],"I69":[144.22,211.57,8.78,9.18],"L69":[178.11,211.57,11.96,9.18],"O69":[217.56,211.57,13.15,9.18],"T69":[283.33,211.57,11.57,9.18],"AG69":[456.59,211.57,13.95,9.18],"AJ69":[499.71,211.57,17.29,9.18],"D71":[84.01,193.22,11.57,9.18],"F71":[105.94,193.22,10.77,9.18],"I71":[144.22,193.22,8.78,9.18],"L71":[178.11,193.22,11.96,9.18],"O71":[217.56,193.22,13.15,9.18],"T71":[283.33,193.22,11.57,9.18],"AG71":[456.59,193.22,13.95,9.18],"AK71":[516.99,193.22,34.7,9.18],"J73":[152.99,174.87,25.11,9.18],"M73":[190.07,174.87,27.49,9.18],"P73":[230.71,174.87,29.48,9.18],"AG73":[456.59,174.87,23.44,9.18],"P76":[230.71,147.8,14.34,9.18],"AB76":[377.84,147.8,11.57,9.18],"AH76":[470.54,147.8,9.49,9.18],"K78":[166.14,129.45,11.96,9.18],"R78":[260.2,129.45,11.57,9.18],"X78":[331.58,129.45,11.57,9.18],"AC78":[389.41,129.45,11.57,9.18],"AH78":[470.54,129.45,9.49,9.18],"K80":[166.14,107.89,11.96,13.3],"R80":[260.2,107.89,11.57,13.3],"V80":[306.46,107.89,13.55,13.3],"AC80":[389.41,107.89,11.57,13.3],"AG80":[456.59,107.89,95.1,13.3],"L82":[178.11,89.54,11.96,9.18],"R82":[260.2,89.54,11.57,9.18],"D84":[84.01,71.18,82.14,9.18],"K84":[166.14,71.18,128.75,9.18],"U84":[294.9,71.18,256.79,9.18],"H87":[134.64,44.11,18.35,9.18],"K87":[166.14,44.11,23.93,9.18],"N87":[202.82,44.11,27.89,9.18],"S87":[271.76,44.11,23.13,9.18]},"p1":{"E90":[78.85,801.65,11.23,9.94],"K90":[155.24,801.65,12.95,9.94],"O90":[210.91,801.65,14.24,9.94],"U90":[294.62,801.65,12.52,9.94],"Z90":[359.35,801.65,213.21,9.94],"L92":[168.19,781.78,12.95,9.94],"T92":[282.1,781.78,12.52,9.94],"Z92":[359.35,781.78,12.52,9.94],"AF92":[442.8,781.78,26.81,9.94],"AK92":[535.01,781.78,12.52,9.94],"L93":[168.19,771.84,12.95,9.94],"R93":[257.07,771.84,315.49,9.94],"K95":[155.24,751.96,12.95,9.94],"M95":[181.14,751.96,13.8,9.94],"S95":[269.58,751.96,12.52,9.94],"U95":[294.62,751.96,12.52,9.94],"AA95":[371.87,751.96,37.55,9.94],"AK95":[535.01,751.96,12.52,9.94],"AM95":[560.05,751.96,12.52,9.94],"J97":[141.01,732.09,14.24,9.94],"L97":[168.19,732.09,12.95,9.94],"O97":[210.91,732.09,110.89,9.94],"AB97":[384.38,732.09,25.03,9.94],"AE97":[422.36,732.09,47.25,9.94],"AH97":[484.72,732.09,62.81,9.94],"AB98":[384.38,722.15,25.03,9.94],"AE98":[422.36,722.15,47.25,9.94],"AH98":[484.72,722.15,62.81,9.94],"K100":[155.24,699.3,12.95,9.94],"M100":[181.14,699.3,13.8,9.94],"Q100":[240.67,699.3,16.39,9.94],"T100":[282.1,699.3,12.52,9.94],"Y100":[346.83,699.3,12.52,9.94],"AE100":[422.36,699.3,20.44,9.94],"AI100":[494.99,699.3,21.3,9.94],"AL100":[547.53,699.3,12.52,9.94],"AA101":[371.87,689.36,200.7,9.94],"K103":[155.24,669.49,12.95,9.94],"P103":[225.15,669.49,15.53,9.94],"U103":[294.62,669.49,12.52,9.94],"Z103":[359.35,669.49,12.52,9.94],"AE103":[422.36,669.49,20.44,9.94],"AJ103":[516.3,669.49,18.71,9.94],"K105":[155.24,649.61,12.95,9.94],"N105":[194.95,649.61,15.96,9.94],"S105":[269.58,649.61,173.21,9.94],"O107":[210.91,629.74,14.24,9.94],"S107":[269.58,629.74,12.52,9.94],"W107":[321.8,629.74,12.52,9.94],"AC107":[396.9,629.74,12.52,9.94],"AI107":[494.99,629.74,21.3,9.94],"L109":[168.19,609.86,12.95,9.94],"S109":[269.58,609.86,12.52,9.94],"Z109":[359.35,609.86,12.52,9.94],"AG109":[469.61,609.86,15.11,9.94],"N111":[194.95,589.99,15.96,9.94],"W111":[321.8,589.99,12.52,9.94],"AE111":[422.36,589.99,20.44,9.94],"AH111":[484.72,589.99,10.28,9.94],"L113":[168.19,570.11,12.95,9.94],"V113":[307.13,570.11,14.67,9.94],"AA113":[371.87,570.11,12.52,9.94],"AE113":[422.36,570.11,20.44,9.94],"AM113":[560.05,570.11,12.52,9.94],"V115":[307.13,550.24,14.67,9.94],"AA115":[371.87,550.24,12.52,9.94],"C117":[46.93,533.35,525.63,6.95],"C118":[46.93,526.4,525.63,6.95],"C119":[46.93,519.45,525.63,6.95],"C120":[46.93,512.5,525.63,6.95],"C121":[46.93,505.55,525.63,6.95],"C122":[46.93,498.61,525.63,6.95],"L139":[168.19,359.48,12.95,9.94],"N139":[194.95,359.48,15.96,9.94],"R139":[257.07,359.48,25.03,9.94],"U139":[294.62,359.48,27.19,9.94],"X139":[334.32,359.48,25.03,9.94],"AH139":[484.72,359.48,10.28,9.94],"AJ139":[516.3,359.48,18.71,9.94],"I141":[131.5,339.6,93.64,9.94],"S141":[269.58,339.6,89.77,9.94],"AE141":[422.36,339.6,150.2,9.94],"G143":[101.74,322.72,109.17,6.95],"W143":[321.8,322.72,12.52,6.95],"Y143":[346.83,322.72,12.52,6.95],"AC143":[396.9,322.72,12.52,6.95],"AF143":[442.8,322.72,26.81,6.95],"R145":[257.07,302.84,12.52,9.94],"W145":[321.8,302.84,12.52,9.94],"Z145":[359.35,302.84,12.52,9.94],"AJ145":[516.3,302.84,18.71,9.94],"E147":[78.85,282.97,11.23,9.94],"I147":[131.5,282.97,9.5,9.94],"L147":[168.19,282.97,12.95,9.94],"O147":[210.91,282.97,14.24,9.94],"U147":[294.62,282.97,12.52,9.94],"Y147":[346.83,282.97,12.52,9.94],"AC147":[396.9,282.97,12.52,9.94],"AK147":[535.01,282.97,12.52,9.94],"AE149":[422.36,263.09,20.44,9.94],"AE150":[422.36,253.15,20.44,9.94],"AE151":[422.36,243.22,20.44,9.94],"G151":[101.74,243.22,19.41,9.94],"O151":[210.91,243.22,14.24,9.94],"C126":[46.93,461.34,94.08,7.45],"J126":[141.01,461.34,27.19,7.45],"L126":[168.19,461.34,12.95,7.45],"M126":[181.14,461.34,13.8,7.45],"N126":[194.95,461.34,74.64,7.45],"S126":[269.58,461.34,89.77,7.45],"Z126":[359.35,461.34,37.55,7.45],"AC126":[396.9,461.34,12.52,7.45],"AD126":[409.41,461.34,12.95,7.45],"AE126":[422.36,461.34,72.63,7.45],"AI126":[494.99,461.34,77.57,7.45],"C127":[46.93,453.89,94.08,7.45],"J127":[141.01,453.89,27.19,7.45],"L127":[168.19,453.89,12.95,7.45],"M127":[181.14,453.89,13.8,7.45],"N127":[194.95,453.89,74.64,7.45],"S127":[269.58,453.89,89.77,7.45],"Z127":[359.35,453.89,37.55,7.45],"AC127":[396.9,453.89,12.52,7.45],"AD127":[409.41,453.89,12.95,7.45],"AE127":[422.36,453.89,72.63,7.45],"AI127":[494.99,453.89,77.57,7.45],"C128":[46.93,446.44,94.08,7.45],"J128":[141.01,446.44,27.19,7.45],"L128":[168.19,446.44,12.95,7.45],"M128":[181.14,446.44,13.8,7.45],"N128":[194.95,446.44,74.64,7.45],"S128":[269.58,446.44,89.77,7.45],"Z128":[359.35,446.44,37.55,7.45],"AC128":[396.9,446.44,12.52,7.45],"AD128":[409.41,446.44,12.95,7.45],"AE128":[422.36,446.44,72.63,7.45],"AI128":[494.99,446.44,77.57,7.45],"C129":[46.93,438.98,94.08,7.45],"J129":[141.01,438.98,27.19,7.45],"L129":[168.19,438.98,12.95,7.45],"M129":[181.14,438.98,13.8,7.45],"N129":[194.95,438.98,74.64,7.45],"S129":[269.58,438.98,89.77,7.45],"Z129":[359.35,438.98,37.55,7.45],"AC129":[396.9,438.98,12.52,7.45],"AD129":[409.41,438.98,12.95,7.45],"AE129":[422.36,438.98,72.63,7.45],"AI129":[494.99,438.98,77.57,7.45],"C130":[46.93,431.53,94.08,7.45],"J130":[141.01,431.53,27.19,7.45],"L130":[168.19,431.53,12.95,7.45],"M130":[181.14,431.53,13.8,7.45],"N130":[194.95,431.53,74.64,7.45],"S130":[269.58,431.53,89.77,7.45],"Z130":[359.35,431.53,37.55,7.45],"AC130":[396.9,431.53,12.52,7.45],"AD130":[409.41,431.53,12.95,7.45],"AE130":[422.36,431.53,72.63,7.45],"AI130":[494.99,431.53,77.57,7.45],"C131":[46.93,424.08,94.08,7.45],"J131":[141.01,424.08,27.19,7.45],"L131":[168.19,424.08,12.95,7.45],"M131":[181.14,424.08,13.8,7.45],"N131":[194.95,424.08,74.64,7.45],"S131":[269.58,424.08,89.77,7.45],"Z131":[359.35,424.08,37.55,7.45],"AC131":[396.9,424.08,12.52,7.45],"AD131":[409.41,424.08,12.95,7.45],"AE131":[422.36,424.08,72.63,7.45],"AI131":[494.99,424.08,77.57,7.45],"C132":[46.93,416.63,94.08,7.45],"J132":[141.01,416.63,27.19,7.45],"L132":[168.19,416.63,12.95,7.45],"M132":[181.14,416.63,13.8,7.45],"N132":[194.95,416.63,74.64,7.45],"S132":[269.58,416.63,89.77,7.45],"Z132":[359.35,416.63,37.55,7.45],"AC132":[396.9,416.63,12.52,7.45],"AD132":[409.41,416.63,12.95,7.45],"AE132":[422.36,416.63,72.63,7.45],"AI132":[494.99,416.63,77.57,7.45],"C133":[46.93,409.17,94.08,7.45],"J133":[141.01,409.17,27.19,7.45],"L133":[168.19,409.17,12.95,7.45],"M133":[181.14,409.17,13.8,7.45],"N133":[194.95,409.17,74.64,7.45],"S133":[269.58,409.17,89.77,7.45],"Z133":[359.35,409.17,37.55,7.45],"AC133":[396.9,409.17,12.52,7.45],"AD133":[409.41,409.17,12.95,7.45],"AE133":[422.36,409.17,72.63,7.45],"AI133":[494.99,409.17,77.57,7.45],"C134":[46.93,401.72,94.08,7.45],"J134":[141.01,401.72,27.19,7.45],"L134":[168.19,401.72,12.95,7.45],"M134":[181.14,401.72,13.8,7.45],"N134":[194.95,401.72,74.64,7.45],"S134":[269.58,401.72,89.77,7.45],"Z134":[359.35,401.72,37.55,7.45],"AC134":[396.9,401.72,12.52,7.45],"AD134":[409.41,401.72,12.95,7.45],"AE134":[422.36,401.72,72.63,7.45],"AI134":[494.99,401.72,77.57,7.45],"C135":[46.93,394.27,94.08,7.45],"J135":[141.01,394.27,27.19,7.45],"L135":[168.19,394.27,12.95,7.45],"M135":[181.14,394.27,13.8,7.45],"N135":[194.95,394.27,74.64,7.45],"S135":[269.58,394.27,89.77,7.45],"Z135":[359.35,394.27,37.55,7.45],"AC135":[396.9,394.27,12.52,7.45],"AD135":[409.41,394.27,12.95,7.45],"AE135":[422.36,394.27,72.63,7.45],"AI135":[494.99,394.27,77.57,7.45],"C136":[46.93,386.81,94.08,7.45],"J136":[141.01,386.81,27.19,7.45],"L136":[168.19,386.81,12.95,7.45],"M136":[181.14,386.81,13.8,7.45],"N136":[194.95,386.81,74.64,7.45],"S136":[269.58,386.81,89.77,7.45],"Z136":[359.35,386.81,37.55,7.45],"AC136":[396.9,386.81,12.52,7.45],"AD136":[409.41,386.81,12.95,7.45],"AE136":[422.36,386.81,72.63,7.45],"AI136":[494.99,386.81,77.57,7.45],"C137":[46.93,379.36,94.08,7.45],"J137":[141.01,379.36,27.19,7.45],"L137":[168.19,379.36,12.95,7.45],"M137":[181.14,379.36,13.8,7.45],"N137":[194.95,379.36,74.64,7.45],"S137":[269.58,379.36,89.77,7.45],"Z137":[359.35,379.36,37.55,7.45],"AC137":[396.9,379.36,12.52,7.45],"AD137":[409.41,379.36,12.95,7.45],"AE137":[422.36,379.36,72.63,7.45],"AI137":[494.99,379.36,77.57,7.45]},"p2":{"Z2":[464.49,799.58,29.27,16.5],"D6":[140.4,765.32,16.58,8.43],"E6":[156.98,765.32,14.64,8.43],"F6":[171.62,765.32,14.64,8.43],"G6":[186.25,765.32,14.64,8.43],"H6":[200.89,765.32,14.64,8.43],"I6":[215.53,765.32,14.64,8.43],"J6":[230.16,765.32,14.64,8.43],"K6":[244.8,765.32,14.64,8.43],"L6":[259.44,765.32,14.64,8.43],"V6":[405.94,765.32,102.46,8.43],"F8":[171.62,754.67,43.91,10.1],"I8":[215.53,754.67,87.82,10.1],"O8":[303.35,754.67,58.55,10.1],"S8":[361.89,754.67,73.32,10.1],"X8":[435.22,754.67,73.18,10.1],"G11":[186.25,732.23,29.27,11.23],"I11":[215.53,732.23,29.27,11.23],"K11":[244.8,732.23,29.27,11.23],"U11":[391.31,732.23,29.27,11.23],"W11":[420.58,732.23,29.27,11.23],"Y11":[449.85,732.23,29.27,11.23],"G13":[186.25,712.03,131.73,10.1],"S13":[361.89,712.03,146.51,10.1],"D16":[140.4,692.39,45.86,14.04],"G16":[186.25,692.39,43.91,14.04],"J16":[230.16,692.39,43.91,14.04],"M16":[274.07,692.39,43.91,14.04],"S16":[361.89,692.39,14.78,14.04],"T16":[376.67,692.39,14.64,14.04],"U16":[391.31,692.39,14.64,14.04],"V16":[405.94,692.39,14.64,14.04],"W16":[420.58,692.39,14.64,14.04],"X16":[435.22,692.39,14.64,14.04],"Y16":[449.85,692.39,14.64,14.04],"Z16":[464.49,692.39,14.64,14.04],"AA16":[479.13,692.39,14.64,14.04],"AB16":[493.76,692.39,14.64,14.04],"H18":[200.89,667.66,117.09,13.5],"S18":[361.89,667.66,146.51,13.5],"D20":[140.4,650.26,16.58,10.66],"F20":[171.62,650.26,14.64,10.66],"O20":[303.35,650.26,14.64,10.66],"P20":[317.98,650.26,14.64,10.66],"Q20":[332.62,650.26,14.64,10.66],"W20":[420.58,650.26,29.27,10.66],"Y20":[449.85,650.26,29.27,10.66],"AA20":[479.13,650.26,29.27,10.66],"F22":[171.62,627.21,146.37,13.5],"T22":[376.67,627.21,131.73,13.5],"D24":[140.4,606.97,45.86,13.5],"G24":[186.25,606.97,43.91,13.5],"J24":[230.16,606.97,43.91,13.5],"M24":[274.07,606.97,43.91,13.5],"S24":[361.89,606.97,14.78,13.5],"T24":[376.67,606.97,14.64,13.5],"U24":[391.31,606.97,14.64,13.5],"V24":[405.94,606.97,14.64,13.5],"W24":[420.58,606.97,14.64,13.5],"X24":[435.22,606.97,14.64,13.5],"Y24":[449.85,606.97,14.64,13.5],"Z24":[464.49,606.97,14.64,13.5],"AA24":[479.13,606.97,14.64,13.5],"AB24":[493.76,606.97,14.64,13.5],"F27":[171.62,583.38,73.18,10.1],"K27":[244.8,583.38,87.82,10.1],"Q27":[332.62,583.38,58.69,10.1],"U27":[391.31,583.38,117.09,10.1],"E29":[156.98,559.77,204.91,16.48],"V29":[405.94,559.77,102.46,16.48],"G31":[186.25,545.74,58.55,8.99],"K31":[244.8,545.74,87.82,8.99],"Q31":[332.62,545.74,58.69,8.99],"U31":[391.31,545.74,117.09,8.99],"E33":[156.98,521.96,351.42,16.48],"F35":[171.62,501.72,14.64,13.5],"H35":[200.89,501.72,14.64,13.5],"N35":[288.71,501.72,87.96,13.5],"W35":[420.58,501.72,29.27,13.5],"Y35":[449.85,501.72,29.27,13.5],"AA35":[479.13,501.72,29.27,13.5],"G37":[186.25,473.98,29.27,20.24],"I37":[215.53,473.98,29.27,20.24],"K37":[244.8,473.98,29.27,20.24],"Q38":[332.62,473.99,175.78,13.5],"G41":[186.25,453.37,14.64,6.75],"I41":[215.53,453.37,14.64,6.75],"M41":[274.07,453.37,14.64,6.75],"R41":[347.26,453.37,14.64,6.75],"T41":[376.67,453.37,14.64,6.75],"E43":[156.98,439.12,58.55,6.75],"M43":[274.07,439.12,14.64,6.75],"S43":[361.89,439.12,29.41,6.75],"U43":[391.31,439.12,29.27,6.75],"W43":[420.58,439.12,29.27,6.75],"G45":[186.25,425.25,14.64,6.75],"I45":[215.53,425.25,14.64,6.75],"U45":[391.31,425.25,73.18,6.75],"F48":[171.62,403.51,14.64,7.5],"H48":[200.89,403.51,14.64,7.5],"J49":[230.16,396.01,102.46,7.5],"Q49":[332.62,396.01,29.27,7.5],"S49":[361.89,396.01,29.41,7.5],"U49":[391.31,396.01,29.27,7.5],"W49":[420.58,396.01,29.27,7.5],"Y49":[449.85,396.01,29.27,7.5],"AA49":[479.13,396.01,29.27,7.5],"C51":[99.46,381.01,116.06,7.5],"J53":[230.16,366.76,117.09,6.75],"T53":[376.67,366.76,102.46,6.75],"C57":[99.46,333.09,101.43,10.1],"H57":[200.89,333.09,29.27,10.1],"J57":[230.16,333.09,29.27,10.1],"L57":[259.44,333.09,29.27,10.1],"N57":[288.71,333.09,14.64,10.1],"O57":[303.35,333.09,14.64,10.1],"F62":[171.62,285.39,14.64,10.1],"J62":[230.16,285.39,14.64,10.1],"O62":[303.35,285.39,14.64,10.1],"H63":[200.89,275.28,14.64,10.1],"U62":[391.31,285.39,117.09,10.1],"U63":[391.31,275.28,117.09,10.1],"E64":[156.98,265.18,336.79,10.1],"AB66":[493.76,247.22,14.64,10.1],"J69":[230.16,221.96,14.64,10.1],"J70":[230.16,211.86,14.64,10.1],"J71":[230.16,201.76,14.64,10.1],"Z69":[464.49,221.96,14.64,10.1],"Z70":[464.49,211.86,14.64,10.1],"Z71":[464.49,201.76,14.64,10.1],"L72":[259.44,193.9,29.27,7.86],"N72":[288.71,193.9,29.27,7.86],"P72":[317.98,193.9,29.27,7.86],"I74":[215.53,173.69,14.64,10.1],"L74":[259.44,173.69,14.64,10.1],"P74":[317.98,173.69,14.64,10.1],"F76":[171.62,153.49,14.64,10.1],"I76":[215.53,153.49,14.64,10.1],"S76":[361.89,153.49,161.14,10.1],"N77":[288.71,143.39,234.33,10.1],"H78":[200.89,133.29,14.64,10.1],"H79":[200.89,123.19,14.64,10.1],"H80":[200.89,113.08,14.64,10.1],"M79":[274.07,123.19,14.64,10.1],"P79":[317.98,123.19,14.64,10.1],"S79":[361.89,123.19,14.78,10.1],"M81":[274.07,102.98,14.64,10.1],"S81":[361.89,102.98,14.78,10.1],"W81":[420.58,102.98,14.64,10.1],"AA81":[479.13,102.98,14.64,10.1]}};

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
    const availW = Math.max(6, w - (opts.padRight ?? 6));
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
    const fullChars = lines.join(' ').length;
    while (fullChars < safe.length && fs > minFs) {
      const nextFs = +(fs - 0.3).toFixed(2);
      if (nextFs < minFs) break;
      const tryLines = dividirLineasPdf(boldFont, safe, nextFs, availW, maxLines);
      fs = nextFs;
      lines = tryLines;
      if (tryLines.join(' ').length >= safe.length) break;
    }

    const lineGap = fs * 1.12;
    const capH = boldFont.heightAtSize(fs, { descender: false });
    const blockH = capH + (lines.length - 1) * lineGap;
    const topBaseline = y + (h + blockH) / 2 - capH;
    const align = opts.align || 'center';

    lines.forEach((ln, idx) => {
      const tw = boldFont.widthOfTextAtSize(ln, fs);
      const drawX = align === 'center'
        ? x + Math.max(1, (w - tw) / 2)
        : x + 2;
      const drawY = topBaseline - idx * lineGap;
      pages[pageIdx].drawText(ln, {
        x: drawX,
        y: drawY,
        size: fs,
        font: boldFont
      });
    });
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

  return { txt, wrap, chk };
}

function drawGeneralAnverso({ txt, wrap, chk }, datosObj, ctx) {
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
  const caracLineas = envolverLineasEstricto(caracTxt, 10, 96);
  for (let i = 0; i < caracLineas.length; i++) {
    txt(p, `C${40 + i}`, caracLineas[i], { align: 'left', fontSize: 6.4 });
  }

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
  txt(p, 'H63', hospSi ? up(datosObj.nombre_hospital) : '', { align: 'left', padRight: 6 });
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

  txt(p, 'D84', !ctx.expNinguno ? up(datosObj.lugar_contacto) : '');
  txt(p, 'K84', !ctx.expNinguno ? up(datosObj.forma_contacto) : '');
  txt(p, 'U84', !ctx.expNinguno ? up(datosObj.origen_objeto) : '', { align: 'left' });
  txt(p, 'H87', !ctx.expNinguno ? ctx.fc.diaPad : '');
  txt(p, 'K87', !ctx.expNinguno ? ctx.fc.mesPad : '');
  txt(p, 'N87', !ctx.expNinguno ? ctx.fc.ano : '');
  txt(p, 'S87', !ctx.expNinguno ? (datosObj.hora_contacto || '') : '');
}

function drawGeneralReverso({ txt, chk }, datosObj, ctx) {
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
  const factLineas = envolverLineasEstricto(partesFactores, 6, 102);
  for (let i = 0; i < factLineas.length; i++) {
    txt(p, `C${117 + i}`, factLineas[i], { align: 'left', fontSize: 6.4 });
  }

  for (let i = 0; i < ctx.todosContactos.length; i++) {
    const r2 = 126 + i;
    const c = ctx.todosContactos[i] || {};
    const hasNom = Boolean(c.nombre && String(c.nombre).trim());
    if (!hasNom) continue;
    const cSexo = up(c.sexo);
    const dirVal = up(c.dir !== undefined ? c.dir : c.direccion);
    const enfermoSi = up(c.enfermo) === 'SI';
    txt(p, `C${r2}`, up(c.nombre), { align: 'left', fontSize: 5.5, minSize: 3.8 });
    txt(p, `J${r2}`, c.edad || '', { fontSize: 5.5 });
    chk(p, `L${r2}`, cSexo === 'M', { fontSize: 5.8 });
    chk(p, `M${r2}`, cSexo === 'F', { fontSize: 5.8 });
    txt(p, `N${r2}`, up(c.relacion), { fontSize: 5.5, minSize: 3.8 });
    txt(p, `S${r2}`, dirVal, { align: 'left', fontSize: 5.3, minSize: 3.6 });
    txt(p, `Z${r2}`, up(c.lugar), { fontSize: 5.3, minSize: 3.6 });
    chk(p, `AC${r2}`, enfermoSi, { fontSize: 5.8 });
    chk(p, `AD${r2}`, !enfermoSi, { fontSize: 5.8 });
    if (enfermoSi) {
      txt(p, `AE${r2}`, c.fecha || '', { fontSize: 5.2 });
      txt(p, `AI${r2}`, up(c.obs), { align: 'left', fontSize: 5.2, minSize: 3.6 });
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
  wrap(p, 'Q38', up(datosObj.diagnostico_cie10), 2, { fontSize: 7.0 });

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
    txt(p, 'J53', ctx.medicoNombre, { align: 'left' });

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
