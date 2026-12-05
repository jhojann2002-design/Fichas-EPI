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

const BOXES = {"p0":{"V4":[306.79,781.63,245.5,9.18],"N6":[203.14,763.28,92.07,9.18],"AC6":[389.73,763.28,23.53,9.18],"AF6":[426.41,763.28,31.08,9.18],"AJ6":[480.93,763.28,71.36,9.18],"L8":[178.43,744.93,66.95,9.18],"Q8":[245.38,744.93,109.65,9.18],"Z8":[355.03,744.93,160.59,9.18],"E11":[95.89,717.4,107.25,9.18],"N11":[203.14,717.4,80.51,9.18],"T11":[283.65,717.4,71.38,9.18],"Z11":[355.03,717.4,58.23,9.18],"AL11":[504.06,717.4,11.57,9.18],"AM11":[515.63,717.4,36.66,9.18],"D14":[84.33,689.88,21.94,9.18],"G14":[117.04,689.88,27.5,9.18],"J14":[153.32,689.88,25.11,9.18],"Q14":[245.38,689.88,49.84,9.18],"X14":[331.9,689.88,34.7,9.18],"AF14":[426.41,689.88,125.87,9.18],"F16":[106.27,671.53,225.63,9.18],"AD16":[401.3,671.53,150.98,9.18],"I18":[144.54,653.17,127.55,9.18],"S18":[272.09,653.17,117.64,9.18],"AC18":[389.73,653.17,162.55,9.18],"I20":[144.54,635.28,407.74,9.18],"M22":[190.39,616.93,361.89,9.18],"S24":[272.09,598.58,23.13,9.18],"V24":[306.79,598.58,25.11,9.18],"Y24":[343.46,598.58,23.13,9.18],"AB24":[378.16,598.58,23.13,9.18],"S26":[272.09,580.22,23.13,9.18],"V26":[306.79,580.22,25.11,9.18],"Y26":[343.46,580.22,23.13,9.18],"AB26":[378.16,580.22,23.13,9.18],"AG26":[443.54,580.22,23.44,9.18],"L27":[178.43,571.05,52.61,9.18],"M29":[190.39,552.7,12.75,9.18],"M30":[190.39,543.52,12.75,9.18],"M31":[190.39,534.35,12.75,9.18],"M32":[190.39,525.17,12.75,9.18],"M33":[190.39,515.99,12.75,9.18],"M34":[190.39,506.82,12.75,9.18],"M35":[190.39,497.64,12.75,9.18],"M36":[190.39,488.47,12.75,9.18],"V29":[306.79,552.7,13.55,9.18],"V30":[306.79,543.52,13.55,9.18],"V31":[306.79,534.35,13.55,9.18],"V32":[306.79,525.17,13.55,9.18],"V33":[306.79,515.99,13.55,9.18],"V34":[306.79,506.82,13.55,9.18],"V35":[306.79,497.64,13.55,9.18],"V36":[306.79,488.47,13.55,9.18],"AE29":[413.26,552.7,13.15,9.18],"AE30":[413.26,543.52,13.15,9.18],"AE31":[413.26,534.35,13.15,9.18],"AE32":[413.26,525.17,13.15,9.18],"AE33":[413.26,515.99,13.15,9.18],"AE34":[413.26,506.82,13.15,9.18],"AE35":[413.26,497.64,13.15,9.18],"AE36":[413.26,488.47,13.15,9.18],"AM29":[515.63,552.7,36.66,9.18],"AM30":[515.63,543.52,36.66,9.18],"AM31":[515.63,534.35,36.66,9.18],"AM32":[515.63,525.17,36.66,9.18],"AM33":[515.63,515.99,36.66,9.18],"AM34":[515.63,506.82,36.66,9.18],"AM35":[515.63,497.64,36.66,9.18],"AM36":[515.63,488.47,36.66,9.18],"H37":[134.96,479.29,254.77,9.18],"C40":[66.4,451.76,485.88,9.18],"C41":[66.4,445.35,485.88,6.42],"C42":[66.4,438.93,485.88,6.42],"C43":[66.4,432.5,485.88,6.42],"C44":[66.4,426.08,485.88,6.42],"C45":[66.4,419.66,485.88,6.42],"C46":[66.4,413.24,485.88,6.42],"C47":[66.4,406.82,485.88,6.42],"C48":[66.4,400.39,485.88,6.42],"C49":[66.4,393.97,485.88,6.42],"I51":[144.54,375.61,8.78,9.18],"K51":[166.46,375.61,11.96,9.18],"P51":[231.04,375.61,195.38,9.18],"AJ51":[480.93,375.61,71.36,9.18],"L53":[178.43,357.26,11.96,9.18],"L54":[178.43,348.09,11.96,9.18],"L55":[178.43,338.91,11.96,9.18],"Y53":[343.46,357.26,11.57,9.18],"AH53":[457.49,357.26,9.49,9.18],"Y54":[343.46,348.09,11.57,9.18],"AH54":[457.49,348.09,9.49,9.18],"AC55":[389.73,338.91,11.57,9.18],"G57":[117.04,320.56,17.93,9.18],"J57":[153.32,320.56,13.15,9.18],"S57":[272.09,320.56,23.13,9.18],"Z57":[355.03,320.56,197.25,9.18],"G60":[117.04,293.49,17.93,9.18],"I60":[144.54,293.49,8.78,9.18],"Q60":[245.38,293.49,26.71,9.18],"T60":[283.65,293.49,23.13,9.18],"W60":[320.33,293.49,23.13,9.18],"AB60":[378.16,293.49,48.25,9.18],"AH60":[457.49,293.49,94.79,9.18],"H63":[134.96,266.42,110.41,9.18],"X63":[331.9,266.42,11.57,9.18],"Z63":[355.03,266.42,11.57,9.18],"AG63":[443.54,266.42,13.95,9.18],"AI63":[466.98,266.42,13.95,9.18],"J65":[153.32,248.07,13.15,9.18],"N65":[203.14,248.07,14.74,9.18],"AF65":[426.41,248.07,31.08,9.18],"AI65":[466.98,248.07,25.51,9.18],"AL65":[504.06,248.07,48.22,9.18],"J67":[153.32,229.72,13.15,9.18],"M67":[190.39,229.72,12.75,9.18],"Q67":[245.38,229.72,15.14,9.18],"D69":[84.33,211.36,11.57,9.18],"F69":[106.27,211.36,10.77,9.18],"I69":[144.54,211.36,8.78,9.18],"L69":[178.43,211.36,11.96,9.18],"O69":[217.89,211.36,13.15,9.18],"T69":[283.65,211.36,11.57,9.18],"AG69":[443.54,211.36,13.95,9.18],"AJ69":[480.93,211.36,11.57,9.18],"D71":[84.33,193.01,11.57,9.18],"F71":[106.27,193.01,10.77,9.18],"I71":[144.54,193.01,8.78,9.18],"L71":[178.43,193.01,11.96,9.18],"O71":[217.89,193.01,13.15,9.18],"T71":[283.65,193.01,11.57,9.18],"AG71":[443.54,193.01,13.95,9.18],"AK71":[492.49,193.01,59.79,9.18],"J73":[153.32,174.66,25.11,9.18],"M73":[190.39,174.66,27.49,9.18],"P73":[231.04,174.66,29.48,9.18],"AG73":[443.54,174.66,23.44,9.18],"P76":[231.04,147.59,14.34,9.18],"AB76":[378.16,147.59,11.57,9.18],"AH76":[457.49,147.59,9.49,9.18],"K78":[166.46,129.24,11.96,9.18],"R78":[260.52,129.24,11.57,9.18],"X78":[331.9,129.24,11.57,9.18],"AC78":[389.73,129.24,11.57,9.18],"AH78":[457.49,129.24,9.49,9.18],"K80":[166.46,107.68,11.96,13.3],"R80":[260.52,107.68,11.57,13.3],"V80":[306.79,107.68,13.55,13.3],"AC80":[389.73,107.68,11.57,13.3],"AG80":[443.54,107.68,108.74,13.3],"L82":[178.43,89.33,11.96,9.18],"R82":[260.52,89.33,11.57,9.18],"D84":[84.33,70.97,82.14,9.18],"K84":[166.46,70.97,128.75,9.18],"U84":[295.22,70.97,257.06,9.18],"H87":[134.96,43.9,18.35,9.18],"K87":[166.46,43.9,23.93,9.18],"N87":[203.14,43.9,27.89,9.18],"S87":[272.09,43.9,23.13,9.18]},"p1":{"E90":[79.1,801.44,11.23,9.94],"K90":[155.52,801.44,12.95,9.94],"O90":[211.21,801.44,14.24,9.94],"U90":[294.93,801.44,12.52,9.94],"Z90":[359.66,801.44,213.07,9.94],"L92":[168.47,781.57,12.95,9.94],"T92":[282.41,781.57,12.52,9.94],"Z92":[359.66,781.57,12.52,9.94],"AF92":[436.91,781.57,18.55,9.94],"AK92":[508.46,781.57,12.52,9.94],"L93":[168.47,771.63,12.95,9.94],"R93":[257.38,771.63,315.35,9.94],"K95":[155.52,751.75,12.95,9.94],"M95":[181.42,751.75,13.82,9.94],"S95":[269.89,751.75,12.52,9.94],"U95":[294.93,751.75,12.52,9.94],"AA95":[372.18,751.75,37.55,9.94],"AK95":[508.46,751.75,12.52,9.94],"AM95":[533.5,751.75,39.23,9.94],"J97":[141.28,731.88,14.24,9.94],"L97":[168.47,731.88,12.95,9.94],"O97":[211.21,731.88,110.91,9.94],"AB97":[384.69,731.88,25.03,9.94],"AE97":[422.67,731.88,32.79,9.94],"AH97":[470.57,731.88,50.41,9.94],"AB98":[384.69,721.94,25.03,9.94],"AE98":[422.67,721.94,32.79,9.94],"AH98":[470.57,721.94,50.41,9.94],"K100":[155.52,699.09,12.95,9.94],"M100":[181.42,699.09,13.82,9.94],"Q100":[240.98,699.09,16.39,9.94],"T100":[282.41,699.09,12.52,9.94],"Y100":[347.14,699.09,12.52,9.94],"AE100":[422.67,699.09,14.24,9.94],"AI100":[480.84,699.09,15.11,9.94],"AL100":[520.98,699.09,12.52,9.94],"AA101":[372.18,689.15,200.55,9.94],"K103":[155.52,669.28,12.95,9.94],"P103":[225.45,669.28,15.54,9.94],"U103":[294.93,669.28,12.52,9.94],"Z103":[359.66,669.28,12.52,9.94],"AE103":[422.67,669.28,14.24,9.94],"AJ103":[495.95,669.28,12.52,9.94],"K105":[155.52,649.4,12.95,9.94],"N105":[195.23,649.4,15.97,9.94],"S105":[269.89,649.4,167.02,9.94],"O107":[211.21,629.53,14.24,9.94],"S107":[269.89,629.53,12.52,9.94],"W107":[322.11,629.53,12.52,9.94],"AC107":[397.21,629.53,12.52,9.94],"AI107":[480.84,629.53,15.11,9.94],"L109":[168.47,609.65,12.95,9.94],"S109":[269.89,609.65,12.52,9.94],"Z109":[359.66,609.65,12.52,9.94],"AG109":[455.46,609.65,15.11,9.94],"N111":[195.23,589.78,15.97,9.94],"W111":[322.11,589.78,12.52,9.94],"AE111":[422.67,589.78,14.24,9.94],"AH111":[470.57,589.78,10.28,9.94],"L113":[168.47,569.9,12.95,9.94],"V113":[307.44,569.9,14.67,9.94],"AA113":[372.18,569.9,12.52,9.94],"AE113":[422.67,569.9,14.24,9.94],"AM113":[533.5,569.9,39.23,9.94],"V115":[307.44,550.03,14.67,9.94],"AA115":[372.18,550.03,12.52,9.94],"C117":[47.17,533.14,525.56,6.95],"C118":[47.17,526.19,525.56,6.95],"C119":[47.17,519.24,525.56,6.95],"C120":[47.17,512.29,525.56,6.95],"C121":[47.17,505.34,525.56,6.95],"C122":[47.17,498.4,525.56,6.95],"L139":[168.47,359.27,12.95,9.94],"N139":[195.23,359.27,15.97,9.94],"R139":[257.38,359.27,25.03,9.94],"U139":[294.93,359.27,27.19,9.94],"X139":[334.63,359.27,25.03,9.94],"AH139":[470.57,359.27,10.28,9.94],"AJ139":[495.95,359.27,12.52,9.94],"I141":[131.78,339.39,93.67,9.94],"S141":[269.89,339.39,89.77,9.94],"AE141":[422.67,339.39,150.06,9.94],"G143":[101.99,322.51,109.22,6.95],"W143":[322.11,322.51,12.52,6.95],"Y143":[347.14,322.51,12.52,6.95],"AC143":[397.21,322.51,12.52,6.95],"AF143":[436.91,322.51,18.55,6.95],"R145":[257.38,302.63,12.52,9.94],"W145":[322.11,302.63,12.52,9.94],"Z145":[359.66,302.63,12.52,9.94],"AJ145":[495.95,302.63,12.52,9.94],"E147":[79.1,282.76,11.23,9.94],"I147":[131.78,282.76,9.5,9.94],"L147":[168.47,282.76,12.95,9.94],"O147":[211.21,282.76,14.24,9.94],"U147":[294.93,282.76,12.52,9.94],"Y147":[347.14,282.76,12.52,9.94],"AC147":[397.21,282.76,12.52,9.94],"AK147":[508.46,282.76,12.52,9.94],"AE149":[422.67,262.88,14.24,9.94],"AE150":[422.67,252.94,14.24,9.94],"AE151":[422.67,243.01,14.24,9.94],"G151":[101.99,243.01,19.42,9.94],"O151":[211.21,243.01,14.24,9.94],"C126":[47.17,461.13,94.11,7.45],"J126":[141.28,461.13,27.19,7.45],"L126":[168.47,461.13,12.95,7.45],"M126":[181.42,461.13,13.82,7.45],"N126":[195.23,461.13,74.66,7.45],"S126":[269.89,461.13,89.77,7.45],"Z126":[359.66,461.13,37.55,7.45],"AC126":[397.21,461.13,12.52,7.45],"AD126":[409.72,461.13,12.95,7.45],"AE126":[422.67,461.13,58.17,7.45],"AI126":[480.84,461.13,91.89,7.45],"C127":[47.17,453.68,94.11,7.45],"J127":[141.28,453.68,27.19,7.45],"L127":[168.47,453.68,12.95,7.45],"M127":[181.42,453.68,13.82,7.45],"N127":[195.23,453.68,74.66,7.45],"S127":[269.89,453.68,89.77,7.45],"Z127":[359.66,453.68,37.55,7.45],"AC127":[397.21,453.68,12.52,7.45],"AD127":[409.72,453.68,12.95,7.45],"AE127":[422.67,453.68,58.17,7.45],"AI127":[480.84,453.68,91.89,7.45],"C128":[47.17,446.23,94.11,7.45],"J128":[141.28,446.23,27.19,7.45],"L128":[168.47,446.23,12.95,7.45],"M128":[181.42,446.23,13.82,7.45],"N128":[195.23,446.23,74.66,7.45],"S128":[269.89,446.23,89.77,7.45],"Z128":[359.66,446.23,37.55,7.45],"AC128":[397.21,446.23,12.52,7.45],"AD128":[409.72,446.23,12.95,7.45],"AE128":[422.67,446.23,58.17,7.45],"AI128":[480.84,446.23,91.89,7.45],"C129":[47.17,438.77,94.11,7.45],"J129":[141.28,438.77,27.19,7.45],"L129":[168.47,438.77,12.95,7.45],"M129":[181.42,438.77,13.82,7.45],"N129":[195.23,438.77,74.66,7.45],"S129":[269.89,438.77,89.77,7.45],"Z129":[359.66,438.77,37.55,7.45],"AC129":[397.21,438.77,12.52,7.45],"AD129":[409.72,438.77,12.95,7.45],"AE129":[422.67,438.77,58.17,7.45],"AI129":[480.84,438.77,91.89,7.45],"C130":[47.17,431.32,94.11,7.45],"J130":[141.28,431.32,27.19,7.45],"L130":[168.47,431.32,12.95,7.45],"M130":[181.42,431.32,13.82,7.45],"N130":[195.23,431.32,74.66,7.45],"S130":[269.89,431.32,89.77,7.45],"Z130":[359.66,431.32,37.55,7.45],"AC130":[397.21,431.32,12.52,7.45],"AD130":[409.72,431.32,12.95,7.45],"AE130":[422.67,431.32,58.17,7.45],"AI130":[480.84,431.32,91.89,7.45],"C131":[47.17,423.87,94.11,7.45],"J131":[141.28,423.87,27.19,7.45],"L131":[168.47,423.87,12.95,7.45],"M131":[181.42,423.87,13.82,7.45],"N131":[195.23,423.87,74.66,7.45],"S131":[269.89,423.87,89.77,7.45],"Z131":[359.66,423.87,37.55,7.45],"AC131":[397.21,423.87,12.52,7.45],"AD131":[409.72,423.87,12.95,7.45],"AE131":[422.67,423.87,58.17,7.45],"AI131":[480.84,423.87,91.89,7.45],"C132":[47.17,416.42,94.11,7.45],"J132":[141.28,416.42,27.19,7.45],"L132":[168.47,416.42,12.95,7.45],"M132":[181.42,416.42,13.82,7.45],"N132":[195.23,416.42,74.66,7.45],"S132":[269.89,416.42,89.77,7.45],"Z132":[359.66,416.42,37.55,7.45],"AC132":[397.21,416.42,12.52,7.45],"AD132":[409.72,416.42,12.95,7.45],"AE132":[422.67,416.42,58.17,7.45],"AI132":[480.84,416.42,91.89,7.45],"C133":[47.17,408.96,94.11,7.45],"J133":[141.28,408.96,27.19,7.45],"L133":[168.47,408.96,12.95,7.45],"M133":[181.42,408.96,13.82,7.45],"N133":[195.23,408.96,74.66,7.45],"S133":[269.89,408.96,89.77,7.45],"Z133":[359.66,408.96,37.55,7.45],"AC133":[397.21,408.96,12.52,7.45],"AD133":[409.72,408.96,12.95,7.45],"AE133":[422.67,408.96,58.17,7.45],"AI133":[480.84,408.96,91.89,7.45],"C134":[47.17,401.51,94.11,7.45],"J134":[141.28,401.51,27.19,7.45],"L134":[168.47,401.51,12.95,7.45],"M134":[181.42,401.51,13.82,7.45],"N134":[195.23,401.51,74.66,7.45],"S134":[269.89,401.51,89.77,7.45],"Z134":[359.66,401.51,37.55,7.45],"AC134":[397.21,401.51,12.52,7.45],"AD134":[409.72,401.51,12.95,7.45],"AE134":[422.67,401.51,58.17,7.45],"AI134":[480.84,401.51,91.89,7.45],"C135":[47.17,394.06,94.11,7.45],"J135":[141.28,394.06,27.19,7.45],"L135":[168.47,394.06,12.95,7.45],"M135":[181.42,394.06,13.82,7.45],"N135":[195.23,394.06,74.66,7.45],"S135":[269.89,394.06,89.77,7.45],"Z135":[359.66,394.06,37.55,7.45],"AC135":[397.21,394.06,12.52,7.45],"AD135":[409.72,394.06,12.95,7.45],"AE135":[422.67,394.06,58.17,7.45],"AI135":[480.84,394.06,91.89,7.45],"C136":[47.17,386.6,94.11,7.45],"J136":[141.28,386.6,27.19,7.45],"L136":[168.47,386.6,12.95,7.45],"M136":[181.42,386.6,13.82,7.45],"N136":[195.23,386.6,74.66,7.45],"S136":[269.89,386.6,89.77,7.45],"Z136":[359.66,386.6,37.55,7.45],"AC136":[397.21,386.6,12.52,7.45],"AD136":[409.72,386.6,12.95,7.45],"AE136":[422.67,386.6,58.17,7.45],"AI136":[480.84,386.6,91.89,7.45],"C137":[47.17,379.15,94.11,7.45],"J137":[141.28,379.15,27.19,7.45],"L137":[168.47,379.15,12.95,7.45],"M137":[181.42,379.15,13.82,7.45],"N137":[195.23,379.15,74.66,7.45],"S137":[269.89,379.15,89.77,7.45],"Z137":[359.66,379.15,37.55,7.45],"AC137":[397.21,379.15,12.52,7.45],"AD137":[409.72,379.15,12.95,7.45],"AE137":[422.67,379.15,58.17,7.45],"AI137":[480.84,379.15,91.89,7.45]},"p2":{"Z2":[472.07,799.01,30.56,16.5],"D6":[133.71,763.25,17.32,8.79],"E6":[151.03,763.25,15.28,8.79],"F6":[166.31,763.25,15.28,8.79],"G6":[181.59,763.25,15.28,8.79],"H6":[196.88,763.25,15.28,8.79],"I6":[212.16,763.25,15.28,8.79],"J6":[227.44,763.25,15.28,8.79],"K6":[242.72,763.25,15.28,8.79],"L6":[258.0,763.25,15.28,8.79],"V6":[410.94,763.25,106.97,8.79],"F8":[166.31,752.12,45.84,10.55],"I8":[212.16,752.12,91.69,10.55],"O8":[303.84,752.12,61.13,10.55],"S8":[364.97,752.12,76.54,10.55],"X8":[441.5,752.12,76.41,10.55],"G11":[181.59,728.67,30.56,11.73],"I11":[212.16,728.67,30.56,11.73],"K11":[242.72,728.67,30.56,11.73],"U11":[395.66,728.67,30.56,11.73],"W11":[426.22,728.67,30.56,11.73],"Y11":[456.79,728.67,30.56,11.73],"G13":[181.59,707.57,137.53,10.55],"S13":[364.97,707.57,152.94,10.55],"D16":[133.71,686.72,47.88,15],"G16":[181.59,686.72,45.84,15],"J16":[227.44,686.72,45.84,15],"M16":[273.28,686.72,45.84,15],"S16":[364.97,686.72,15.41,15],"T16":[380.38,686.72,15.28,15],"U16":[395.66,686.72,15.28,15],"V16":[410.94,686.72,15.28,15],"W16":[426.22,686.72,15.28,15],"X16":[441.5,686.72,15.28,15],"Y16":[456.79,686.72,15.28,15],"Z16":[472.07,686.72,15.28,15],"AA16":[487.35,686.72,15.28,15],"AB16":[502.63,686.72,15.28,15],"H18":[196.88,659.99,122.25,15],"S18":[364.97,659.99,152.94,15],"D20":[133.71,641.83,17.32,11.13],"F20":[166.31,641.83,15.28,11.13],"O20":[303.84,641.83,15.28,11.13],"P20":[319.13,641.83,15.28,11.13],"Q20":[334.41,641.83,15.28,11.13],"W20":[426.22,641.83,30.56,11.13],"Y20":[456.79,641.83,30.56,11.13],"AA20":[487.35,641.83,30.56,11.13],"F22":[166.31,616.86,152.81,15],"T22":[380.38,616.86,137.53,15],"D24":[133.71,594.83,47.88,15],"G24":[181.59,594.83,45.84,15],"J24":[227.44,594.83,45.84,15],"M24":[273.28,594.83,45.84,15],"S24":[364.97,594.83,15.41,15],"T24":[380.38,594.83,15.28,15],"U24":[395.66,594.83,15.28,15],"V24":[410.94,594.83,15.28,15],"W24":[426.22,594.83,15.28,15],"X24":[441.5,594.83,15.28,15],"Y24":[456.79,594.83,15.28,15],"Z24":[472.07,594.83,15.28,15],"AA24":[487.35,594.83,15.28,15],"AB24":[502.63,594.83,15.28,15],"F27":[166.31,569.75,76.41,10.55],"K27":[242.72,569.75,91.69,10.55],"Q27":[334.41,569.75,61.25,10.55],"U27":[395.66,569.75,122.25,10.55],"E29":[151.03,552.5,213.94,9.38],"V29":[410.94,552.5,106.97,9.38],"G31":[181.59,537.85,61.13,9.38],"K31":[242.72,537.85,91.69,9.38],"Q31":[334.41,537.85,61.25,9.38],"U31":[395.66,537.85,122.25,9.38],"E33":[151.03,514.98,213.94,15],"F35":[166.31,492.95,15.28,15],"H35":[196.88,492.95,15.28,15],"N35":[288.56,492.95,91.82,15],"W35":[426.22,492.95,30.56,15],"Y35":[456.79,492.95,30.56,15],"AA35":[487.35,492.95,30.56,15],"G37":[181.59,462.67,30.56,22.03],"I37":[212.16,462.67,30.56,22.03],"K37":[242.72,462.67,30.56,22.03],"Q38":[334.41,462.67,183.5,15],"G41":[181.59,440.26,15.28,7.5],"I41":[212.16,440.26,15.28,7.5],"M41":[273.28,440.26,15.28,7.5],"R41":[349.69,440.26,15.28,7.5],"T41":[380.38,440.26,15.28,7.5],"E43":[151.03,424.51,61.13,7.5],"M43":[273.28,424.51,15.28,7.5],"S43":[364.97,424.51,30.69,7.5],"U43":[395.66,424.51,30.56,7.5],"W43":[426.22,424.51,30.56,7.5],"G45":[181.59,409.13,15.28,7.5],"I45":[212.16,409.13,15.28,7.5],"U45":[395.66,409.13,76.41,7.5],"F48":[166.31,385.6,15.28,8.25],"H48":[196.88,385.6,15.28,8.25],"J49":[227.44,377.72,106.97,7.88],"Q49":[334.41,377.72,30.56,7.88],"S49":[364.97,377.72,30.69,7.88],"U49":[395.66,377.72,30.56,7.88],"W49":[426.22,377.72,30.56,7.88],"Y49":[456.79,377.72,30.56,7.88],"AA49":[487.35,377.72,30.56,7.88],"C51":[90.97,361.23,121.18,8.25],"J53":[227.44,345.48,122.25,7.5],"T53":[380.38,345.48,106.97,7.5],"C57":[90.97,309.62,105.9,10.55],"H57":[196.88,309.62,30.56,10.55],"J57":[227.44,309.62,30.56,10.55],"L57":[258.0,309.62,30.56,10.55],"N57":[288.56,309.62,15.28,10.55],"O57":[303.84,309.62,15.28,10.55],"F62":[166.31,259.81,15.28,10.55],"J62":[227.44,259.81,15.28,10.55],"O62":[303.84,259.81,15.28,10.55],"H63":[196.88,249.26,15.28,10.55],"U62":[395.66,259.81,122.25,10.55],"U63":[395.66,249.26,122.25,10.55],"E64":[151.03,238.72,351.6,10.55],"AB66":[502.63,219.97,15.28,10.55],"J69":[227.44,193.6,15.28,10.55],"J70":[227.44,183.05,15.28,10.55],"J71":[227.44,172.51,15.28,10.55],"Z69":[472.07,193.6,15.28,10.55],"Z70":[472.07,183.05,15.28,10.55],"Z71":[472.07,172.51,15.28,10.55],"L72":[258.0,164.31,30.56,8.2],"N72":[288.56,164.31,30.56,8.2],"P72":[319.13,164.31,30.56,8.2],"I74":[212.16,143.21,15.28,10.55],"L74":[258.0,143.21,15.28,10.55],"P74":[319.13,143.21,15.28,10.55],"F76":[166.31,122.12,15.28,10.55],"I76":[212.16,122.12,15.28,10.55],"S76":[364.97,122.12,168.22,10.55],"N77":[288.56,111.57,244.63,10.55],"H78":[196.88,101.02,15.28,10.55],"H79":[196.88,90.48,15.28,10.55],"H80":[196.88,79.93,15.28,10.55],"M79":[273.28,90.48,15.28,10.55],"P79":[319.13,90.48,15.28,10.55],"S79":[364.97,90.48,15.41,10.55],"M81":[273.28,69.38,15.28,10.55],"S81":[364.97,69.38,15.41,10.55],"W81":[426.22,69.38,15.28,10.55],"AA81":[487.35,69.38,15.28,10.55]}};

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
  txt(p, 'I20', ctx.dirCompletaRes, { align: 'left' });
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
  txt(p, 'AB60', hospSi ? up(datosObj.hc_hosp) : '');
  txt(p, 'AH60', hospSi ? up(datosObj.servicio_hosp) : '');
  txt(p, 'H63', hospSi ? up(datosObj.nombre_hospital) : '', { align: 'left' });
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
  txt(p, 'E29', ctx.dirCompletaRes, { align: 'left' });
  txt(p, 'V29', datosObj.telefono || '');

  txt(p, 'G31', ctx.paisProb);
  txt(p, 'K31', ctx.provProb);
  txt(p, 'Q31', ctx.cantProb);
  txt(p, 'U31', ctx.parrProb);
  txt(p, 'E33', ctx.dirProb, { align: 'left' });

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
    wrap(p, 'N77', ctx.hepFactoresResumen, 2, { align: 'left', fontSize: 5.5, minSize: 3.8 });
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
